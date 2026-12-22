export const customerNamePattern = /^(?=.{1,150}$)(?=.*\p{L})[\p{L}\p{M} '’-]+$/u;
export function validCustomerName(value: string | null | undefined) {
  const name = value?.trim() ?? '';
  return name.length <= 150 && customerNamePattern.test(name);
}
