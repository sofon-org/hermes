# CDR gravado pelo Kamailio direto no Postgres, particionado por mês

O módulo `acc` do Kamailio, com CDR por dialog, grava direto no Postgres numa tabela particionada por mês. Retenção padrão de 2 anos: partições mais antigas são removidas ou arquivadas automaticamente. O RabbitMQ não entra no caminho do CDR: com até 1000 canais o volume é baixo, e uma fila a mais só acrescentaria um ponto de perda entre a chamada e o registro.
