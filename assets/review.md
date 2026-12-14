# Sistema Bruno
GERAL


Clientes são separados por cidade, 
cada cesta básica é separada em duas parcelas 2 parcelas de 380
vincular o pagamento ao cliente, mesmo que seja x valor ainda assim vai abater doresto das parcelas
760 o valor da cesta,
lançamento por endereço separado por cidade, cada cliente tem um codigo de ficha
- Reodernar itens do mmenu lateral

itenos provaveis de remoção:
- produtos

FICHA
- codigo da ficha, gera automatico ainda, mas campo é editavel
- quanto o cliente ja pagou ou não
- acrescenar cidade na ficha
- adicionar vendedor vinculado ao cliente
- efeturar ação de pagamento na ficha com valor editavel, marcação da primeia ou segunda parcela automatico, colocar botoes de confirmar pagamento de primeira parcela ou todas

FILTROS
- cidade
- codigo da ficha
- nome

LOGIN
- um pra cada
- recuperação de senha

TELA INCIAL
- Valores reais das vendas
- Cidade (varias ou unicas)
- data
- valor vendido 
- valor recebido

VENDAS
- no cadastro da venda vincular quem fez a venda, puxar automatico vendedor responsavel, possivel mudar
- venda imediata
- remover forma de entrega
- ao criar venda, permitir colocar data de vencimento da primeira e segunda parcela

PEDIDOS

- trocar o kanban por status de vendas
- adicionar mesmos filtros da tela fichas
- fichas quitadas nao aparecem

FLUXO GERAL
- Vendedor faz a venda na hora com o cliente e pega os dados do cliente
- Cliente faz o primeiro pagamento até após 30 dias
- Bruno faz o cadastro da ficha do cliente 
- Cadastra a venda vinculada ao cliente
- Caso  cliente ja tenha feito um pagamento ele lança na ficha dele
- Caso valor pago seja maior ou menor que o valor da parcela a diferença é passada para o proximo mes (abatido do valor total) deixar em vermelho quanto falta
- pode ser mais de uma ficha pro mesmo cliente
- cadastro de cliente é diferente do cadastro de ficha

FLUXO EM TELA

- bruno cadastra o cliente uma unica vez, ele entra na tela de fichario, cria uma nova ficha, puxa o dropdown de clientes, e o lojista vinculado a ele, na ficha fica só os dados das parcelas e vendas.

**Tecnico**

Definir stack forma de hospedagem, e banco e etc.