# Vídeo Flovatar: o que mudou

Uma seção por versão, a mais nova em cima, em linguagem de quem usa. A versão de cima é a `versao` do módulo no
`modulos.json` (o `ferramentas/checar.sh` confere).

## 0.1.0

- Primeira versão do Estúdio: você envia a narração (e, se tiver, o JSON com o tempo de cada palavra); o agente propõe
  os planos presos às palavras e você aprova; ele escreve a cena (`main.js` e `usa.json`) e confere quadro a quadro; um
  revisor só de leitura olha as folhas de quadros e aponta problemas (até 3 rodadas); você aprova a folha de teste; o
  Estúdio renderiza, confere o MP4 e entrega.
- O motor que já fazia a série à mão (`flov.js`, peças, fichas de personagem) agora mora na pasta do módulo, com
  auditoria automática (`tools/audit.mjs`), folhas de quadros (`tools/folha.mjs`) e o contrato da cena (`CONTRATO.md`).
- O catálogo de peças do Flovatar não vem junto: fica nos dados deste computador (`tools/catalogo.mjs`).
