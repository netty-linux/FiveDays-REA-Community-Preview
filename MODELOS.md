# Modelos locais — FiveDays REA

## Comece pelo modelo leve da Community Preview 0.1

O Qwen2.5 Coder 1.5B Instruct Q4_K_M é o único modelo registrado nesta prévia. O download oficial tem aproximadamente 1,12 GB. Uma máquina com 8 GB de RAM é um ponto de partida estimado (a velocidade e a memória real variam).

1. Execute o script `PrepararModelos.ps1` seguindo o [README](README.md), ou obtenha o [GGUF oficial da Qwen](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/blob/main/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf).
2. Salve `qwen2.5-coder-1.5b-instruct-q4_k_m.gguf` em `local-models/models/`. Confira SHA-256 `cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046`.
3. Abra o programa, vá em **IA Local → Atualizar**, selecione o modelo, confirme **Carregar** e teste no Engine Talking.

## Referências públicas dos modelos do FiveDays principal

As fontes abaixo são dos modelos de base utilizados ou avaliados no projeto principal. Os tamanhos são dos artefatos locais históricos, não garantia da versão disponível hoje. As quantizações privadas e os pesos ajustados não foram publicados. **Não baixe todos para testar a Community Preview 0.1:** apenas o modelo de 1.5B acima está registrado nesta versão. A inclusão de outros modelos requer validação posterior.

| Modelo de referência | Tamanho local aproximado | Fonte oficial |
|---|---:|---|
| Qwen2.5 Coder 7B Instruct Q4_K_M | 4,36 GiB | [Qwen GGUF](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF) |
| Qwen3.5 4B Q4_K_M | 2,55 GiB | [Qwen, modelo base](https://huggingface.co/Qwen/Qwen3.5-4B) |
| IBM Granite 4.0 H-Micro Q4_K_M | 1,81 GiB | [IBM Granite GGUF](https://huggingface.co/ibm-granite/granite-4.0-h-micro-GGUF) |
| OLMoE 1B/7B Instruct Q4_K_M | 3,92 GiB | [AllenAI GGUF](https://huggingface.co/allenai/OLMoE-1B-7B-0924-Instruct-GGUF) |
| DeepSeek Coder V2 Lite Instruct Q4 | 9,65 GiB | [DeepSeek, modelo base](https://huggingface.co/deepseek-ai/DeepSeek-Coder-V2-Lite-Instruct) |
| Qwen3 Embedding 0.6B Q8_0 | 639 MB | [Qwen Embedding GGUF](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF) |

Para estudo em outro cliente compatível, abra **Files and versions** na página oficial; escolha a quantização apropriada apenas se compatível, confira licença e SHA-256. Os modelos base em Transformers não são automaticamente GGUF. OLMoE e DeepSeek são experimentais no projeto principal; Qwen Embedding representa texto em vetores, não conversa. Outros modelos especializados da edição privada, incluindo Dolphin e DeepHat, não integram esta edição comunitária.

O modelo pode gerar e revisar texto, mas não é um compilador. A prévia não executa código gerado.
