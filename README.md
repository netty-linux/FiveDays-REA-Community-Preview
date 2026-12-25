# FiveDays REA — Community Preview 0.1

Prévia experimental para testar o chat local, a interface R38, a organização manual de projetos, a biblioteca de texto e a revisão/relatório manual. **Não é a edição privada completa**. Não inclui automação de pentest, execução de código gerado, ferramentas externas, histórico, pesos treinados, dados, credenciais, modelos ou runtime do computador do mantenedor.

## Instalar pelo CMD usando Git

```cmd
git clone https://github.com/vhdepaula062-ai/FiveDays-REA-Community-Preview.git
cd FiveDays-REA-Community-Preview
```

Ou envie a uma LLM: **Instale o FiveDays para mim a partir deste repositório e siga o arquivo LLM-INSTALL.md.**

- [Guia de instalação assistida por LLM](LLM-INSTALL.md)
- [Modelos locais, fontes oficiais e compatibilidade](MODELOS.md)

## Primeiro uso (Windows 10/11 x64)

1. Baixe o ZIP do repositório e extraia tudo em uma pasta gravável no seu computador.
2. Leia o script PrepararModelos.ps1. Abra o PowerShell nessa pasta e execute `.\PrepararModelos.ps1` (sem alterar políticas de segurança). Se o Windows não permitir o script, faça a instalação manual abaixo.
3. O script pede confirmação, baixa aproximadamente 1,12 GB do modelo Qwen2.5-Coder-1.5B-Instruct Q4_K_M e o runtime CPU oficial llama.cpp, confere os hashes e deixa os arquivos na pasta local-models. Não inicia nenhum programa nem solicita senhas.
4. Abra **FiveDays Community Preview.exe**. Em IA Local / Engine Talking, clique Atualizar, escolha Qwen2.5 Coder 1.5B e Carregar. Depois envie uma pergunta curta de teste. O processamento do chat fica no PC. Não execute códigos sugeridos pelo modelo sem revisão.

Sugestão inicial: 8 GB de RAM, Windows x64 e pelo menos 4 GB de espaço livre. A velocidade varia com CPU e RAM; esses requisitos são estimativas, não uma certificação de desempenho.

### Instalação manual
- Modelo oficial: [Qwen2.5-Coder-1.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/blob/main/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf). Baixe o arquivo exato qwen2.5-coder-1.5b-instruct-q4_k_m.gguf em local-models/models/. SHA-256: cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046.
- Runtime CPU: [llama.cpp b10661](https://github.com/ggml-org/llama.cpp/releases/tag/b10661). Baixe llama-b10661-bin-win-cpu-x64.zip, confira SHA-256 3b6f60586da145371cea04ed3a1d02dea58122b4cc33a5885e304194663d7b13 ([atestação oficial](https://github.com/ggml-org/llama.cpp/attestations/43506547)) e extraia todos os arquivos do runtime em local-models/runtime/ de modo que llama-server.exe esteja diretamente nessa pasta.
- Qwen é distribuído sob Apache-2.0; llama.cpp sob MIT. Os downloads são feitos diretamente dos distribuidores, não são incluídos neste repositório.

## Teste sugerido
- Abra sem modelo: a interface deve indicar que ainda não há modelo.
- Prepare o modelo, atualize o catálogo e confirme o carregamento.
- Pergunte: quanto é 19 + 24? Deve haver texto legível. Peça uma explicação e verifique Copiar; se o limite for atingido, utilize Continuar resposta.
- Crie um projeto de exemplo sem dados reais e salve uma anotação. Registre problema, passos, versão, RAM e CPU aproximadas, sem expor arquivos pessoais.

## Estado da validação
Build do aplicativo e verificações simuladas de resposta/continuação realizados; instalação completa em um PC limpo e uma resposta real do modelo de 1.5B não foram validadas. Esta é uma prévia de teste, não uma versão estável. O modelo leve é base oficial; não contém o treinamento privado FiveDays.

## Fonte e privacidade
Fonte do aplicativo disponível para avaliação. A licença específica do código do projeto será definida pelo mantenedor antes da distribuição aberta formal. As licenças dos componentes de terceiros permanecem independentes. Não envie credenciais, dados pessoais, arquivos de clientes ou pesos em issues.


SHA-256 do executável desta prévia: cdbbd6a37448ba91eda0711e32bf58d83b52c740f49f9aaa05dd146ccdcb43a0
