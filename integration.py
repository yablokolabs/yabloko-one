"""Integration tests for a real Qwen tokenizer and a real, reduced Qwen3 network."""

import os
import tempfile
import unittest

import torch
from transformers import AutoTokenizer, Qwen3Config, Qwen3ForCausalLM

from release import BASE, REVISION, dataset, prompt
from train import encode, fit


class FinetuneTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tok = AutoTokenizer.from_pretrained(
            os.environ.get("TOKENIZER_DIR", BASE), revision=REVISION
        )

    def test_token_boundaries(self):
        for task in ("fde", "sales"):
            brief, label = dataset(task).train()[0]
            text = self.tok.apply_chat_template(
                [
                    dict(role="system", content=dataset(task).SYSTEM),
                    dict(role="user", content=brief),
                ],
                add_generation_prompt=True,
                tokenize=False,
            )
            self.assertEqual(prompt(task, brief), text)
            ids, labels = encode(self.tok, task, brief, label)
            target = [token for token in labels if token != -100]
            self.assertEqual(self.tok.decode(ids[: -len(target)]), text)
            self.assertEqual(ids[-len(target) :], target)
            self.assertEqual(target[-1], self.tok.eos_token_id)
            import json

            self.assertEqual(json.loads(self.tok.decode(target[:-1])), label)

    def test_adapter_roundtrip(self):
        from peft import PeftModel

        torch.manual_seed(42)
        cfg = Qwen3Config(
            num_hidden_layers=1,
            hidden_size=32,
            intermediate_size=64,
            num_attention_heads=2,
            num_key_value_heads=1,
            head_dim=16,
            vocab_size=len(self.tok),
            tie_word_embeddings=True,
        )
        model = Qwen3ForCausalLM(cfg)
        initial = {k: v.detach().clone() for k, v in model.state_dict().items()}
        text = torch.tensor([[20, 31, 17, 14]])
        base = model.eval()(text).logits.detach()
        with tempfile.TemporaryDirectory() as directory:
            trained, _ = fit(
                model,
                self.tok,
                "sales",
                dataset("sales").train()[:2],
                directory,
                epochs=1,
                batch_size=2,
            )
            changed = trained.eval()(text).logits.detach()
            self.assertFalse(torch.equal(changed, base))
            unloaded = trained.unload().eval()
            torch.testing.assert_close(unloaded(text).logits, base)
            other = Qwen3ForCausalLM(cfg)
            other.load_state_dict(initial)
            loaded = PeftModel.from_pretrained(other, directory).eval()
            torch.testing.assert_close(loaded(text).logits, changed)
            with loaded.disable_adapter():
                torch.testing.assert_close(loaded(text).logits, base)
