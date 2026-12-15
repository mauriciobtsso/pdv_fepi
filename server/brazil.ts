export function digits(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

export function normalizeCnpj(value: string): string {
  return digits(value);
}

export function normalizeCpf(value: string): string {
  return digits(value);
}

export function normalizeCep(value: string): string {
  return digits(value).slice(0, 8);
}

export function normalizePhone(value: string): string {
  return digits(value).slice(0, 13);
}

function repeated(value: string): boolean {
  return /^([0-9])\1+$/.test(value);
}

export function isValidCpf(value: string): boolean {
  const cpf = normalizeCpf(value);
  if (cpf.length !== 11 || repeated(cpf)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i);
  let digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  if (digit !== Number(cpf[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i);
  digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  return digit === Number(cpf[10]);
}

export function isValidCnpj(value: string): boolean {
  const cnpj = normalizeCnpj(value);
  if (cnpj.length !== 14 || repeated(cnpj)) return false;
  const check = (length: number) => {
    let sum = 0;
    let weight = length === 12 ? 5 : 6;
    for (let i = 0; i < length; i++) {
      sum += Number(cnpj[i]) * weight;
      weight = weight === 2 ? 9 : weight - 1;
    }
    const digit = sum % 11 < 2 ? 0 : 11 - (sum % 11);
    return digit;
  };
  return check(12) === Number(cnpj[12]) && check(13) === Number(cnpj[13]);
}

export function isValidCep(value: string): boolean {
  return /^\d{8}$/.test(normalizeCep(value));
}

export function isValidBrazilianPhone(value: string): boolean {
  const phone = normalizePhone(value);
  if (phone.length === 10) return /^[1-9]{2}[2-5]\d{7}$/.test(phone);
  if (phone.length === 11) return /^[1-9]{2}9\d{8}$/.test(phone);
  return false;
}

export function formatCnpj(value: string): string {
  const cnpj = normalizeCnpj(value);
  return cnpj.length === 14 ? cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : value;
}

export function formatCep(value: string): string {
  const cep = normalizeCep(value);
  return cep.length === 8 ? cep.replace(/^(\d{5})(\d{3})$/, "$1-$2") : value;
}

export function formatPhone(value: string): string {
  const phone = normalizePhone(value);
  if (phone.length === 11) return phone.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  if (phone.length === 10) return phone.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
  return value;
}
