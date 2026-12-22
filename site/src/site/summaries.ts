import type { Language } from '../config.js';
import type { RepoSummary } from '../github/types.js';
import { clip } from './html.js';

// These short captions are used only for entries that pass the live public inventory.
const summaries: Record<string, [string, string]> = {
  'my-portifolio': [
    'A bilingual portfolio generated from public GitHub activity and published with GitHub Pages.',
    'Portfólio bilíngue que resume a atividade pública no GitHub e é publicado pelo GitHub Pages.',
  ],
  '2026-iot-cda-g4': [
    'Python software for a resource-constrained IoT device, built with my MSc group.',
    'Aplicação Python para um dispositivo IoT com recursos limitados, em equipe no mestrado.',
  ],
  'finploit-android': [
    'The Finploit Android app, written in Kotlin.',
    'Aplicativo Android do Finploit, desenvolvido em Kotlin.',
  ],
  'trotinete-scooter5': [
    'An open Android app for the Xiaomi Electric Scooter 5.',
    'Aplicativo Android de código aberto para a Xiaomi Electric Scooter 5.',
  ],
  'finance-front': [
    'A web interface for managing finances, built with TypeScript.',
    'Interface web em TypeScript para gestão de finanças.',
  ],
  nestjs: [
    'My first project exploring the structure of a NestJS application.',
    'Primeira experiência com a estrutura de uma aplicação NestJS.',
  ],
  'chat-bot-whatsapp': [
    'An AI chatbot for WhatsApp conversations, built with TypeScript.',
    'Chatbot em TypeScript que usa IA em conversas pelo WhatsApp.',
  ],
  'instagram-api': [
    'A TypeScript project exploring integration with Instagram.',
    'Projeto em TypeScript para estudar a integração com o Instagram.',
  ],
  'projeto-ipma': [
    'A TypeScript project working with data from Portugal’s weather institute, IPMA.',
    'Projeto TypeScript com dados do Instituto Português do Mar e da Atmosfera.',
  ],
  'pizza-shop': [
    'A web application for a pizza shop, built in TypeScript.',
    'Aplicação web em TypeScript para uma pizzaria.',
  ],
  pomodoro: [
    'A focus timer that alternates work sessions and short breaks.',
    'Temporizador que alterna sessões de foco com pequenas pausas.',
  ],
  'money-transactions': [
    'A React and TypeScript interface for tracking financial transactions.',
    'Interface em React e TypeScript para acompanhar transações financeiras.',
  ],
  'blog-page': [
    'A JavaScript project exploring blog page layouts.',
    'Projeto JavaScript para explorar o layout de uma página de blog.',
  ],
  sudoku: [
    'A Sudoku game built as a programming exercise for DIO.',
    'Jogo de Sudoku desenvolvido como exercício de programação da DIO.',
  ],
  'password-react-native': [
    'A mobile password utility built with React Native.',
    'Utilitário de senhas para celular desenvolvido com React Native.',
  ],
  apiblog: ['A JavaScript API for a blog.', 'API em JavaScript para um blog.'],
  innout: [
    'A PHP course project for recording arrivals and departures.',
    'Projeto de curso em PHP para registrar entradas e saídas.',
  ],
  'parking-system': ['A C# exercise for managing a parking lot.', 'Exercício em C# para gerenciar um estacionamento.'],
  'ecommerce-site': [
    'An online store interface using Blade templates.',
    'Interface de loja virtual com templates Blade.',
  ],
  'my-blog': ['A personal blog built with TypeScript.', 'Blog pessoal desenvolvido com TypeScript.'],
  'landing-react': [
    'A landing page built with React components.',
    'Página de apresentação criada com componentes React.',
  ],
  apirest: [
    'A small REST API built to practice JavaScript.',
    'API REST para praticar o desenvolvimento em JavaScript.',
  ],
  'music-video': [
    'A Java coursework project about music and video.',
    'Trabalho de faculdade em Java sobre música e vídeo.',
  ],
  'tela-simply': [
    'A university exercise in designing a streaming app interface.',
    'Exercício de faculdade sobre a interface de um aplicativo de streaming.',
  ],
  'tela-de-login': [
    'A login screen built as a Java interface exercise.',
    'Tela de login para praticar a criação de interfaces em Java.',
  ],
  projetoreportei: [
    'A PHP application for an interdisciplinary university project.',
    'Aplicação em PHP desenvolvida na disciplina de Projeto Integrador.',
  ],
  minhabagunca: [
    'A collection of small programming experiments.',
    'Coleção de exercícios e experimentos de programação.',
  ],
};

export function describe(repo: RepoSummary, lang: Language) {
  const pair = summaries[repo.name.toLowerCase()];
  if (Array.isArray(pair)) return pair[lang === 'en' ? 0 : 1];
  if (repo.description?.trim()) return clip(repo.description, 160);
  const stack = [repo.language, ...repo.topics.slice(0, 3)].filter(Boolean).join(' · ');
  return (lang === 'en' ? 'Public project' : 'Projeto público') + (stack ? ' · ' + clip(stack, 120) : '');
}
