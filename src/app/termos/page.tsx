import { LegalPage } from '@/components/legal/LegalPage'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Termos de Uso · Celebre' }

// Texto-base: revisar com assessoria jurídica antes do lançamento (ver docs/PRODUCAO.md)
export default function TermosPage() {
  return (
    <LegalPage title="Termos de Uso" updatedAt="dezembro de 2026">
      <p>
        Ao criar uma conta ou usar o Celebre você concorda com estes termos. Se não concordar, não
        use o serviço.
      </p>
      <h2>O serviço</h2>
      <p>
        O Celebre oferece ferramentas para organizar eventos: lista de convidados, convites com
        confirmação de presença, mesas, presentes, tarefas, fornecedores e check-in.
      </p>
      <h2>Sua conta</h2>
      <ul>
        <li>Você é responsável por manter sua senha em sigilo e pelas ações feitas na sua conta.</li>
        <li>As informações cadastradas devem ser verdadeiras.</li>
      </ul>
      <h2>Dados de convidados</h2>
      <p>
        Ao cadastrar convidados, você declara ter base legal para tratar esses dados e para
        compartilhá-los com o Celebre a fim de organizar o seu evento, conforme a{' '}
        <a href="/privacidade" className="text-primary underline">
          Política de Privacidade
        </a>
        .
      </p>
      <h2>Uso aceitável</h2>
      <p>
        Não é permitido usar o Celebre para enviar spam, conteúdo ilegal, ofensivo ou para coletar
        dados de pessoas sem autorização.
      </p>
      <h2>Disponibilidade</h2>
      <p>
        Trabalhamos para manter o serviço no ar, mas ele pode passar por manutenções e
        instabilidades. Recomendamos exportar a lista de convidados antes do dia do evento.
      </p>
      <h2>Contato</h2>
      <p>contato@celebre.app</p>
    </LegalPage>
  )
}
