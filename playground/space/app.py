"""On-demand inference for the Yabloko FDE playground."""

import spaces  # isort: skip

import gradio as gr
import torch
from peft import PeftModel
from service import normalize, validated
from transformers import AutoModelForCausalLM, AutoTokenizer

from release import BASE, REVISION
from train import generate

tokenizer = AutoTokenizer.from_pretrained(BASE, revision=REVISION, padding_side="left")
base = AutoModelForCausalLM.from_pretrained(
    BASE,
    revision=REVISION,
    dtype=torch.bfloat16,
    attn_implementation="sdpa",
    use_kernels=False,
)
model = (
    PeftModel.from_pretrained(
        base,
        "yablokolabs/Yabloko-FDE-4B",
        torch_device="cpu",
        revision="be3e508eb74ba2cefb5ad925b5261de855f26948",
    )
    .to("cuda")
    .eval()
)


@spaces.GPU(duration=30)
def infer(text):
    return generate(model, tokenizer, "fde", [text])[0]


def architecture(brief: str):
    try:
        brief = normalize(brief)
        return validated(brief, infer(brief))
    except ValueError as e:
        raise gr.Error("Include the exact project name, main users and features in English.") from e


demo = gr.Interface(
    fn=architecture,
    inputs=gr.Textbox(label="Business brief", lines=6, max_lines=20, max_length=2400),
    outputs=gr.JSON(label="Architecture plan"),
    api_name="generate",
    title="Yabloko FDE",
    description=(
        "Extract a scope plan from a short English business brief. Include a product name, "
        "its users and the capabilities they need. Use fictional data. "
        "[Open the diagram editor](https://fde.yablokolabs.com/)."
    ),
    flagging_mode="never",
    analytics_enabled=False,
)
demo.queue(max_size=12, default_concurrency_limit=1).launch()
