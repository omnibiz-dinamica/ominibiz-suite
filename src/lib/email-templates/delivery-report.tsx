import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { resolveBrand, styles, type BrandProps } from './_brand'

/**
 * 15/12/2026 — Relatório de entrega (fotos antes/depois + assinatura do
 * supervisor). Vai para quem tirou as fotos, na língua do sistema dessa pessoa.
 */
type Lang = 'pt-BR' | 'en' | 'nl-BE' | 'fr-BE'

const TEXT: Record<Lang, {
  title: string
  intro: (client: string, n: string) => string
  button: string
  expires: (days: number) => string
  noLink: string
  attached: string
  footer: (brand: string) => string
}> = {
  'pt-BR': {
    title: 'Relatório de entrega',
    intro: (c, n) => `O relatório de entrega${n ? ` n.º ${n}` : ''} do cliente ${c} foi enviado com as fotos e a assinatura do supervisor.`,
    button: 'Abrir o PDF',
    expires: (d) => `Este link funciona durante ${d} dias.`,
    noLink: 'Abra o relatório na aplicação.',
    attached: 'O PDF do relatório segue em anexo.',
    footer: (b) => `${b} · Este e-mail foi enviado automaticamente.`,
  },
  en: {
    title: 'Delivery report',
    intro: (c, n) => `The delivery report${n ? ` no. ${n}` : ''} for ${c} was submitted with the photos and the supervisor's signature.`,
    button: 'Open the PDF',
    expires: (d) => `This link works for ${d} days.`,
    noLink: 'Open the report in the app.',
    attached: 'The report PDF is attached.',
    footer: (b) => `${b} · This e-mail was sent automatically.`,
  },
  'nl-BE': {
    title: 'Opleveringsrapport',
    intro: (c, n) => `Het opleveringsrapport${n ? ` nr. ${n}` : ''} voor ${c} is verzonden met de foto's en de handtekening van de verantwoordelijke.`,
    button: 'De pdf openen',
    expires: (d) => `Deze link werkt ${d} dagen.`,
    noLink: 'Open het rapport in de app.',
    attached: 'De pdf van het rapport zit in de bijlage.',
    footer: (b) => `${b} · Deze e-mail werd automatisch verzonden.`,
  },
  'fr-BE': {
    title: 'Rapport de livraison',
    intro: (c, n) => `Le rapport de livraison${n ? ` n° ${n}` : ''} pour ${c} a été envoyé avec les photos et la signature du responsable.`,
    button: 'Ouvrir le PDF',
    expires: (d) => `Ce lien fonctionne pendant ${d} jours.`,
    noLink: "Ouvrez le rapport dans l'application.",
    attached: 'Le PDF du rapport est en pièce jointe.',
    footer: (b) => `${b} · Cet e-mail a été envoyé automatiquement.`,
  },
}

function pick(lang: unknown) {
  return TEXT[(lang as Lang) in TEXT ? (lang as Lang) : 'pt-BR']
}

interface Props extends BrandProps {
  language?: string
  clientName?: string
  reportNumber?: number | null
  downloadUrl?: string
  appUrl?: string
  days?: number
  /** 16/12/2026: o PDF vai em anexo (sem link para fora da app). */
  attached?: boolean
}

const Email = ({ language, clientName, reportNumber, downloadUrl, appUrl, days = 30, attached, ...brandProps }: Props) => {
  const brand = resolveBrand(brandProps)
  const t = pick(language)
  const client = clientName || '—'
  return (
    <Html lang={language || 'pt-BR'} dir="ltr">
      <Head />
      <Preview>{`${t.title} — ${client}`}</Preview>
      <Body style={styles.main}>
        <Container style={styles.container}>
          <Section style={styles.header}>
            <Img src={brand.logoUrl} alt={brand.name} style={styles.logo} />
          </Section>
          <Heading style={styles.h1}>{t.title}</Heading>
          <Text style={styles.text}>{t.intro(client, reportNumber ? String(reportNumber) : '')}</Text>
          {attached ? (
            <Section style={styles.card}>
              <Text style={{ ...styles.text, margin: 0 }}>{t.attached}</Text>
              {appUrl ? (
                <Text style={{ ...styles.small, margin: '8px 0 0' }}>
                  <a href={appUrl}>{t.noLink}</a>
                </Text>
              ) : null}
            </Section>
          ) : downloadUrl ? (
            <>
              <Button href={downloadUrl} style={{ ...styles.buttonBase, backgroundColor: brand.primary }}>
                {t.button}
              </Button>
              <Text style={{ ...styles.text, marginTop: '16px' }}>{t.expires(days)}</Text>
            </>
          ) : (
            <Section style={styles.card}>
              <Text style={{ ...styles.text, margin: 0 }}>
                {appUrl ? <a href={appUrl}>{t.noLink}</a> : t.noLink}
              </Text>
            </Section>
          )}
          <Text style={styles.small}>{t.footer(brand.name)}</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    `${pick(d.language).title}${d.clientName ? ` — ${d.clientName}` : ''}${d.reportNumber ? ` (${d.reportNumber})` : ''}`,
  displayName: 'Relatório de entrega',
  previewData: {
    language: 'pt-BR',
    clientName: 'KFC Freiham',
    reportNumber: 432,
    downloadUrl: 'https://example.com/relatorio.pdf',
    days: 30,
  },
} satisfies TemplateEntry
