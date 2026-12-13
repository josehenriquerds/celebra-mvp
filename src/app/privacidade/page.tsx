import { LegalPage } from '@/components/legal/LegalPage'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Política de Privacidade · Celebre' }

// Texto-base: revisar com assessoria jurídica antes do lançamento (ver docs/PRODUCAO.md)
export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de Privacidade" updatedAt="dezembro de 2026">
      <p>
        O Celebre ajuda anfitriões a organizar eventos. Esta política explica quais dados pessoais
        tratamos, por quê e como você exerce seus direitos previstos na Lei Geral de Proteção de
        Dados (Lei 13.709/2018).
      </p>
      <h2>Quem é quem</h2>
      <p>
        O <strong>anfitrião</strong> que cadastra a lista de convidados é o controlador dos dados dos
        seus convidados. O Celebre atua como operador, tratando esses dados apenas para prestar o
        serviço ao anfitrião. Para os dados da própria conta do anfitrião, o Celebre é o controlador.
      </p>
      <h2>Dados que tratamos</h2>
      <ul>
        <li>Anfitriões: nome, e-mail, telefone e senha (guardada com hash).</li>
        <li>
          Convidados: nome, telefone, e-mail (se informado), resposta de presença, número de
          acompanhantes e crianças, restrições alimentares, recados, reservas de presentes e
          registro de entrada no evento.
        </li>
        <li>Dados técnicos: registros de acesso e cookies necessários para manter a sessão.</li>
      </ul>
      <h2>Para que usamos</h2>
      <ul>
        <li>Montar a lista de convidados, mesas, presentes e o check-in do evento.</li>
        <li>Mostrar ao convidado o convite, recados dos anfitriões e a lista de presentes.</li>
        <li>Segurança da conta e prevenção de abuso.</li>
      </ul>
      <p>Não vendemos dados pessoais nem os usamos para publicidade de terceiros.</p>
      <h2>Restrições alimentares</h2>
      <p>
        Informações sobre alergias ou dieta podem revelar dados de saúde. Elas são opcionais, ficam
        visíveis apenas para os anfitriões do evento e servem só para o planejamento do cardápio.
      </p>
      <h2>Seus direitos</h2>
      <p>
        Pelo link do convite, o convidado pode baixar uma cópia dos seus dados e pedir a exclusão
        dos seus dados daquele evento a qualquer momento. Anfitriões podem remover convidados e
        excluir dados pela área do evento. Também é possível pedir acesso, correção ou exclusão
        pelo canal de contato abaixo.
      </p>
      <h2>Retenção</h2>
      <p>
        Os dados de um evento ficam disponíveis enquanto o anfitrião mantiver o evento e são
        excluídos quando o anfitrião ou o convidado pede a exclusão.
      </p>
      <h2>Contato</h2>
      <p>Encarregado de dados (DPO): privacidade@celebre.app</p>
    </LegalPage>
  )
}
