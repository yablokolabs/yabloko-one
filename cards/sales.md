---
license: apache-2.0
language:
- en
base_model: Qwen/Qwen3-4B-Instruct-2507
base_model_relation: adapter
library_name: peft
pipeline_tag: text-generation
tags:
- lora
- qwen3
- sales
- information-extraction
- structured-output
---

# Yabloko-Sales-4B

Find one outstanding promise made by a sales representative in a short English transcript. This experimental **LoRA adapter** from [Yabloko Labs](https://yablokolabs.com/) returns the action, a literal deadline if given and the timestamp of the representative's statement.

## Example

```text
[00:03:30] Customer: What would a replacement boiler cost?
[00:03:42] Rep: I'll email you a written quote by Tuesday afternoon.
[00:03:51] Customer: Perfect, thank you.
```

```json
{
  "action": "send_quote",
  "deadline": "Tuesday afternoon",
  "timestamp": "00:03:42"
}
```

The supported actions are `send_quote`, `call_back`, `send_info` and `book_visit`. All three values should be null when there is no firm, outstanding promise. A missing deadline is null. Verify the transcript and relevant activity records before contacting a customer. A recording alone cannot establish whether a promise was later fulfilled.

## Run locally

Use Python 3.12 and a BF16-capable CUDA GPU. Review the source before running it. The base weights are downloaded separately on first use.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install huggingface-hub==2.8.0
hf download yablokolabs/Yabloko-Sales-4B --local-dir yabloko-sales
cd yabloko-sales
python -m pip install -r requirements.txt
python infer.py sales < examples/sales.txt
```

Replace the input file with a transcript in the same format. Use one utterance per line with a unique timestamp. The CLI checks that a predicted timestamp identifies one representative turn and any deadline appears in that turn. An invalid prediction causes an error exit. Treat that separately from a valid all-null response. The CLI limits the prompt to 4,096 tokens and generation to 128 tokens.

## Evaluation

We trained on 200 synthetic transcripts and tested on 24 separately written calls, including 16 positives and 8 negatives. Both runs used the same task instruction, greedy decoding and no in-context examples. Exact match requires every field. A failed validation counts as an error for all fields.

| Check | Unmodified Qwen | With adapter |
| --- | ---: | ---: |
| Passed validation | 17/24 | 23/24 |
| Exact JSON object | 8/24 | 19/24 |
| Action | 14/24 | 19/24 |
| Deadline | 9/24 | 22/24 |
| Timestamp | 14/24 | 20/24 |
| False alerts on negatives | 3/8 | 2/8 |
| Missed or invalid on positives | 3/16 | 2/16 |

The adapter raised false alerts for another person's promise and a task completed during the call. It also paraphrased one deadline, which failed validation. The small synthetic test does not establish performance on real calls. Review results manually. Multiple commitments, long calls, transcription errors, multilingual speech and ambiguous speaker labels are outside the evaluation. Use synthetic or approved inputs and avoid automatic outreach.

Run `python verify.py sales` to rescore the included predictions without a GPU. Inspect [base outputs](base.json), [adapter outputs](adapter.json) and [training results](results.json).

## Training and licence

We trained 4,866,048 adapter parameters against [Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/tree/cdbee75f17c01a7cc42f958dc650907174af0554) on one NVIDIA L40S. We used BF16 base weights and rank-8 LoRA on the query, value and output projections. The training run used three epochs, batch size 8, peak learning rate 0.00015 and seed 410. Only answer tokens and the end token contributed to the loss. Run `python train.py sales` to reproduce the procedure. The [data generator](sales.py) contains the task instruction, fictional training cases and evaluation labels. No customer calls were used.

The adapter, examples and reference code use [Apache 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. Load this adapter with the pinned base model. The repository contains the adapter weights only.
