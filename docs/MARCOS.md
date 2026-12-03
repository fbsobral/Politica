# Marcos para rollback

Pontos seguros da `main` para onde dá para voltar, se uma mudança não agradar.

## Antes da simplificação da experiência (3/dez/2026)

- **Commit:** `06362f9` (E-mails com cabeçalho da marca)
- **O que vem depois dele:** a rodada de simplificação (resumos em linguagem simples, faxina de vocabulário,
  "Sua cidade em 1 minuto", menos interrupções, cartões no celular, "Lia, me explica esta tela", "quem cuida disso").

### Como voltar

Tudo de uma vez (a `main` volta exatamente a esse ponto):

```bash
git checkout main && git pull
git revert --no-edit 06362f9..HEAD
git push origin main
```

O `revert` desfaz as mudanças criando novos commits, sem apagar o histórico; dá para voltar atrás do rollback
depois, se mudar de ideia. Para desfazer só uma parte, reverta apenas o commit daquela mudança
(cada mudança da rodada está num commit separado, com a descrição do que faz).

## Antes da segunda rodada (termos explicados, "o que eu posso fazer", telas agrupadas) (3/dez/2026)

- **Commit:** `6eb45ac` (Simplificação 6/6)
- Para voltar só esta segunda rodada: `git revert --no-edit 6eb45ac..HEAD && git push origin main`
