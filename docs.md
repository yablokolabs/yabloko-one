# Noridoc: Yabloko-One

Path: @/

### Overview

- Two independent LoRA adapters share a pinned revision of `Qwen/Qwen3-4B-Instruct-2507`. Each adapter needs the base weights, the matching tokenizer and its own task prompt.
- Sales extracts a single outstanding promise from an English sales call. FDE extracts the scope of a software system from an English business brief. Both tasks return JSON.

### How it fits into the larger codebase

- `release.dataset` selects the task module. Each module owns its system instruction, seeded training examples and separately written evaluation cases. Both splits use fictional inputs.
- `release.training_pair` checks each target against its input before encoding. Inference uses the same prompt builder. It rejects empty input and reserved chat markers. Treat the remaining text as untrusted.
- Pass generated JSON through `release.check` before using a prediction. A validation error needs separate handling from a valid Sales result with all fields null.
- `diagrams.render` converts a checked FDE plan into Mermaid system context and container views. The renderer cleans actor and system labels and maps features to predefined nodes and relationships. The protocols and storage choices are design assumptions for review.

### Core Implementation

- `train.encode` masks the prompt during training. Only the JSON answer and end token contribute to the loss. Batch padding is also masked.
- `train.run` evaluates the base, fits a task adapter and reloads the saved adapter for evaluation. It unloads the adapter without merging before the next task. Keep training and evaluation data separate.
- Both evaluations use greedy generation on the same cases. The output directory contains raw predictions alongside the expected answers. Invalid responses stay in the denominator. Exact match compares decoded objects, including feature order.
- `integration.py` checks prompt boundaries against the tokenizer's chat template. A small, randomly initialised Qwen3 network tests whether saving, reloading and disabling an adapter reproduce the expected logits. This exercise checks the training pipeline only.

### Things to Know

- Sales requires a unique representative turn at the predicted timestamp. Any supplied deadline must occur in that turn. A literal match can still describe a request or a withdrawn offer. The transcript cannot prove that a later follow-up happened.
- FDE requires actor and system names to occur in the brief and accepts unique features from a fixed vocabulary. Review exclusions and future plans manually. A valid feature can still be out of scope.
- Sales holdouts use different dialogue and FDE holdouts use different product names. Shared conventions and synthetic wording limit generalisation. Keep evaluation cases out of training data and prompt examples. If they guide tuning, create a fresh holdout before reporting results.
- Evaluation files include full inputs. Use only data approved for the intended storage and release. Test on independently labelled, authorised examples before using predictions in a customer workflow.

Created and maintained by Nori.
