/** Mapa "Como uma venda acontece?": o modelo que o Grupo SRV usa com os clientes. **texto** sai em destaque vermelho. */
export type RowKind = "texto" | "topicos" | "circulo" | "checklist";
export interface JourneyStage { id: string; name: string; icon: string; color: string; /** % que chega a esta etapa vinda da anterior */ rate: string }
export interface CheckItem { id: string; text: string; done: boolean }
export interface JourneyRow { id: string; label: string; kind: RowKind; icon: string; tag: string; text: Record<string, string>; checks: Record<string, CheckItem[]> }
export interface Journey { title: string; stages: JourneyStage[]; rows: JourneyRow[]; background: string; showStudy: boolean }

export const DEFAULT_RATES: Record<string, number> = { atracao: 5, consideracao: 20, acao: 10, apologia: 20 };
const IDS = ["descoberta", "atracao", "consideracao", "acao", "apologia"];
const by = <T,>(values: T[]): Record<string, T> => Object.fromEntries(IDS.map((id, i) => [id, values[i]]));
const row = (id: string, label: string, kind: RowKind, text: string[] = [], checks: string[][] = [], tag = ""): JourneyRow => ({
  id, label, kind, icon: "", tag, text: text.length ? by(text) : {},
  checks: checks.length ? by(checks.map((list, s) => list.map((t, i) => ({ id: `${id}-${s}-${i}`, text: t, done: false })))) : {},
});

export const journeyTemplate = (): Journey => ({
  title: "Como uma venda acontece?",
  background: "",
  showStudy: true,
  stages: ["Descoberta", "Atração", "Consideração", "Ação", "Apologia"].map((name, i) => ({ id: IDS[i], name, icon: "", color: "#666666", rate: "" })),
  rows: [
    row("representa", "O que representa?", "texto", [
      "Exposição do consumidor a marca através de anúncios e/ou **recomendações de outras pessoas.**",
      "Algumas marcas vão despertar o **interesse do consumidor** o suficiente para que ele dê atenção e lembre da marca.",
      "Depois de ser atraído, algumas marcas passam pelo filtro e o consumidor pesquisa **ativamente** para obter mais informações sobre elas.",
      "O consumidor **decide comprar** e interage de forma mais profunda ao longo da experiência de consumo do produto/serviço.",
      "A depender da experiência anterior, o consumidor pode desenvolver uma forte fidelidade à empresa, refletida em **retenção, recompra e defesa da marca.**",
    ]),
    row("impressao", "Impressão do consumidor", "circulo", ["Eu sei", "Eu gosto", "Quero saber mais", "Vou comprar", "Eu recomendo"]),
    row("acontece", "Como acontece?", "topicos", [
      "Sendo exposto a anúncios online.\nDescobrindo a marca através de conteúdo gratuito.\nRecomendações de influenciadores.\nRecomendações de familiares e amigos.\n...",
      "Clicando em um anúncio para ir até um site de conteúdo, uma página de vendas, um formulário, etc.\n...",
      "Falando com um time de vendas.\nConversando com conhecidos.\nPesquisando/perguntando em fóruns e comunidades.\nTestando o produto na loja.\n...",
      "Comprar o produto na loja física, no ecommerce ou delivery.\nAssinar o contrato do serviço.\nConsumir o produto/serviço.\n...",
      "Continuar comprando o produto/serviço.\nManter a assinatura ativa.\nRecomendar a marca a outros consumidores.\n...",
    ]),
    row("influencia", "Como você influencia?", "topicos", [
      "Gerenciando os anúncios online.\nFazendo parcerias com influenciadores relevantes no setor do cliente.",
      "Com design, copy e audiovisual chamativos.\nDirecionando o tráfego para as pessoas certas com mensagens alinhadas.",
      "Garantindo acessibilidade de informações sobre a oferta.\nCom um time disponível para tirar dúvidas.\nCom um bom F.A.Q acessível.\nCom uma boa área de depoimentos de clientes.\nMonitorando as avaliações online da empresa.",
      "Aprimorando e treinando o time comercial.\nOtimizando o checkout, as páginas de vendas e as mensagens de whatsapp.\nTestando scripts de vendas diferentes.\nCom ofertas de downsell para casos em que o cliente não comprar a oferta principal.",
      "Ajudando o seu cliente a criar uma experiência memorável para o consumidor.\nAumentando a indicação ativa com incentivos.",
    ]),
    row("simples", "Checklist de um projeto simples", "checklist", [], [
      ["Conjunto de anúncios de exploração focando em uma única oferta.", "Parcerias com pequenos influenciadores relevantes no setor do cliente."],
      ["Anúncios de produção enxuta: fotos e vídeos de celular, artes simples.", "Segmentando os anúncios dentro do que o orçamento permitir."],
      ["Informações acessíveis sobre a oferta.", "Time (ainda que de uma pessoa) disponível para tirar dúvidas."],
      ["Estratégias “humanizadas” de conversão: venda 1 a 1 no whatsapp, ligação ou visita à empresa."],
      ["Programas de indicação ativa com incentivos."],
    ], "-R$"),
    row("complexo", "Checklist de um projeto complexo", "checklist", [], [
      ["Conjunto de anúncios de exploração para múltiplas ofertas, múltiplos públicos e em múltiplas plataformas.", "Parcerias com influenciadores relevantes no setor do cliente.", "Criação e distribuição de conteúdo relevante para atrair audiência."],
      ["Anúncios de produção enxuta: fotos e vídeos de celular, artes simples.", "Anúncios de produção sofisticada com bom design, produção audiovisual e copywriting.", "Diferentes anúncios e páginas com personalizações para diferentes ofertas e diferentes grupos de consumidores."],
      ["Informações acessíveis sobre a oferta.", "Time (ainda que de uma pessoa) disponível para tirar dúvidas.", "F.A.Q acessível e completo.", "Área de depoimentos de clientes.", "Serviço de sucesso do cliente para minimizar avaliações negativas resolvendo experiências ruins com o produto/serviço."],
      ["Estratégias “humanizadas” de conversão: venda 1 a 1 no whatsapp, ligação ou visita à empresa.", "Estratégias escaláveis de conversão: venda direto no checkout, venda através de VSL.", "Treinamento de time comercial.", "Desenvolvimento de apresentações comerciais.", "Ofertas de cross sell e upsell pra elevar o valor médio de compra."],
      ["Programas de indicação ativa com incentivos.", "Processo de “encantamento” pós compra para criar uma experiência memorável."],
    ], "+R$"),
  ],
});
