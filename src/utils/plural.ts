/** "1 bill", "3 bills". Pass the plural form when it isn't just +s. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
