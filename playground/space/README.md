---
title: Yabloko FDE
emoji: 📐
colorFrom: blue
colorTo: indigo
sdk: gradio
sdk_version: 6.34.0
python_version: '3.12'
app_file: app.py
models:
  - yablokolabs/Yabloko-FDE-4B
  - Qwen/Qwen3-4B-Instruct-2507
license: apache-2.0
---

# Yabloko FDE

This Space runs [Yabloko-FDE-4B](https://huggingface.co/yablokolabs/Yabloko-FDE-4B) on demand. It uses a pinned Qwen base and the published LoRA adapter. [Open the interactive editor](https://fde.yablokolabs.com/) to turn a plan into an editable diagram.

Enter an English brief with a project name and user group. Use fictional examples and keep confidential information out of the public demo. The service checks that names appear in the input and features are recognised. A human must review the design and fill in missing requirements.
