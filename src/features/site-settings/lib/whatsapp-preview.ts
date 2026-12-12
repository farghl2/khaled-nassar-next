/**
 * The WhatsApp post as the template makes it (spec 08 §8.1), with sample text: `*bold*` stays as typed,
 * the way WhatsApp shows it before sending. Unknown placeholders are left as they are.
 */
export function whatsappPreview(template: string, sample: { title: string; points: string; link: string }): string {
  return template.replace(/\{(title|points|link)\}/g, (_, name: keyof typeof sample) => sample[name]);
}
