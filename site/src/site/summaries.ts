import type { Language } from '../config.js';
import type { RepoSummary } from '../github/types.js';
import { clip } from './html.js';

type Caption = [titleEn: string, titlePt: string, summaryEn: string, summaryPt: string];

// Only consulted after a project passes the public inventory and is not already featured.
const captions: Record<string, Caption> = {
  'my-portifolio': [
    'GitHub Pages portfolio',
    'Portfólio no GitHub Pages',
    'Publishes this bilingual site and refreshes the project list every six hours.',
    'Publica este site bilíngue e atualiza a lista de projetos a cada seis horas.',
  ],
  '2026-iot-cda-g4': [
    'IoT sensor simulator',
    'Simulador de sensores IoT',
    'Sends temperature, pressure and humidity readings to the gateway and responds to its commands.',
    'Envia leituras de temperatura, pressão e umidade ao gateway e responde aos seus comandos.',
  ],
  'finploit-android': [
    'Finploit for Android',
    'Finploit para Android',
    'Scans receipts, tracks savings goals and creates monthly spending reports.',
    'Digitaliza recibos, acompanha metas de economia e gera relatórios mensais de gastos.',
  ],
  'trotinete-scooter5': [
    'Xiaomi Scooter 5 companion',
    'Controle da Xiaomi Scooter 5',
    'Connects to the scooter over Bluetooth and records trips using GPS.',
    'Conecta o celular à trotinete por Bluetooth e registra os trajetos por GPS.',
  ],
  'finance-front': [
    'Finance dashboard',
    'Painel financeiro',
    'Lets people set budgets, track financial goals and compare prices over time.',
    'Permite definir orçamentos, acompanhar metas financeiras e consultar o histórico de preços.',
  ],
  nestjs: [
    'Product catalog API',
    'API de catálogo de produtos',
    'Uses NestJS and Prisma to manage products and categories.',
    'Usa NestJS e Prisma para gerenciar produtos e categorias.',
  ],
  'chat-bot-whatsapp': [
    'WhatsApp chatbot',
    'Chatbot para WhatsApp',
    'Uses AI to reply to incoming messages.',
    'Usa IA para responder às mensagens recebidas.',
  ],
  'instagram-api': [
    'Instagram integration',
    'Integração com o Instagram',
    'A NestJS service for publishing photos, retrieving posts and sending direct messages.',
    'Serviço em NestJS para publicar fotos, consultar publicações e enviar mensagens diretas.',
  ],
  'projeto-ipma': [
    'Faro weather forecast',
    'Previsão do tempo em Faro',
    'Displays forecasts from Portugal’s weather service, IPMA, in a Next.js app.',
    'Exibe em uma página Next.js as previsões do Instituto Português do Mar e da Atmosfera.',
  ],
  'pizza-shop': [
    'Pizzeria dashboard',
    'Painel para pizzarias',
    'Tracks orders from approval to delivery and shows daily revenue.',
    'Acompanha os pedidos da aprovação à entrega e mostra a receita diária.',
  ],
  pomodoro: [
    'Pomodoro timer',
    'Temporizador Pomodoro',
    'Alternates focus sessions with short breaks.',
    'Alterna sessões de foco com pequenas pausas.',
  ],
  'money-transactions': [
    'Transaction tracker',
    'Controle de transações',
    'A React app for recording and searching transactions and checking balances.',
    'Aplicação em React para registrar transações, pesquisar lançamentos e consultar o saldo.',
  ],
  'blog-page': [
    'Blog feed',
    'Feed de blog',
    'Combines posts, author profiles and comments in a React interface.',
    'Reúne publicações, perfis de autores e comentários em uma interface React.',
  ],
  sudoku: [
    'Sudoku',
    'Sudoku',
    'A puzzle game developed for a DIO course.',
    'Jogo de lógica desenvolvido em um curso da DIO.',
  ],
  'password-react-native': [
    'Password generator',
    'Gerador de senhas',
    'A mobile app built with React Native.',
    'Aplicativo para celular desenvolvido com React Native.',
  ],
  apiblog: [
    'Blog API',
    'API de blog',
    'Manages posts, authors, categories and tags in Strapi.',
    'Gerencia publicações, autores, categorias e tags no Strapi.',
  ],
  innout: [
    'InNOut',
    'InNOut',
    'A sign-in screen and user model for a time clock app.',
    'Tela de acesso e cadastro de usuários para um sistema de ponto.',
  ],
  'parking-system': [
    'Parking management',
    'Gestão de estacionamento',
    'A console application for tracking vehicles in a parking lot.',
    'Aplicação de console para controlar a entrada e saída de veículos.',
  ],
  'ecommerce-site': [
    'Online store',
    'Loja virtual',
    'Laravel storefront with separate dashboards for sellers and administrators.',
    'Loja em Laravel com painéis separados para vendedores e administradores.',
  ],
  'my-blog': [
    'Personal blog',
    'Blog pessoal',
    'A Next.js blog with article templates and components documented in Storybook.',
    'Blog em Next.js com modelos de artigos e componentes documentados no Storybook.',
  ],
  'landing-react': [
    'React landing page',
    'Página de apresentação',
    'Builds menus and sections from API data using reusable components.',
    'Monta menus e seções com dados de uma API e componentes reutilizáveis em React.',
  ],
  apirest: [
    'Student records API',
    'API de alunos',
    'Manages student records, photos and authenticated user accounts.',
    'Gerencia cadastros de alunos, fotos e contas de usuário com autenticação.',
  ],
  'music-video': [
    'Music and video',
    'Música e vídeo',
    'An Android app with separate screens for audio, video and maps.',
    'Aplicativo Android com telas de áudio, vídeo e mapas.',
  ],
  'tela-simply': [
    'Simply',
    'Simply',
    'An Android interface for a streaming service.',
    'Interface de um serviço de streaming para Android.',
  ],
  'tela-de-login': [
    'Android login screen',
    'Tela de login para Android',
    'An exercise in navigating between screens.',
    'Exercício de navegação entre telas.',
  ],
  projetoreportei: [
    'Reportei',
    'Reportei',
    'A university project with registration, sign-in and an administration panel.',
    'Projeto acadêmico com cadastro, login e painel de administração.',
  ],
  minhabagunca: [
    'Web design exercises',
    'Exercícios de design web',
    'Experiments with CSS layouts, forms, gradients and animations.',
    'Experimentos com layouts, formulários, gradientes e animações em CSS.',
  ],
};

export function projectInfo(repo: RepoSummary, lang: Language) {
  const caption = captions[repo.name.toLowerCase()];
  if (Array.isArray(caption)) {
    const [titleEn, titlePt, summaryEn, summaryPt] = caption;
    return lang === 'en' ? { title: titleEn, description: summaryEn } : { title: titlePt, description: summaryPt };
  }
  const description = repo.description?.trim();
  return { title: repo.name, description: description ? clip(description, 160) : '' };
}
