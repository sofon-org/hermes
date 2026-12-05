# CDR gravado pelo Kamailio direto no Postgres, particionado por mês

O módulo `acc` do Kamailio, com CDR por dialog, grava direto no Postgres numa tabela particionada por mês. Retenção padrão de 2 anos: partições mais antigas são removidas ou arquivadas automaticamente. 

**Revisado pelo ADR-0015:** o INSERT assíncrono perdia o CDR com o Postgres fora do ar, então o CDR passa por uma fila durável do RabbitMQ, com o INSERT direto como reserva.
