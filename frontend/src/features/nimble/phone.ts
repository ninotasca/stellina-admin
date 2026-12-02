import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min'

export function formatCrmPhone(value: string): { text: string; country?: CountryCode } {
  const raw = value.trim()
  const input = raw.replace(/^00\s*/, '+')
  const parse = (number: string) => parsePhoneNumberFromString(number, { defaultCountry: 'US', extract: false })
  let phone = parse(input)
  if (!phone?.isPossible() && /^52/.test(input)) phone = parse(`+${input}`)

  // Older Mexican mobile numbers may still include the retired 1 after +52.
  if (phone?.country === 'MX' && /^1\d{10}$/.test(phone.nationalNumber)) {
    const updated = parse(`+52${phone.nationalNumber.slice(1)}`)
    if (updated && phone.ext) updated.setExt(phone.ext)
    phone = updated
  }

  if (!phone?.isPossible()) return { text: raw }
  if (phone.country === 'US') return { text: phone.formatNational() }
  return { text: phone.formatInternational(), country: phone.country }
}
