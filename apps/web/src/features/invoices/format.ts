export const yen = (amount: string | number | bigint) =>
  BigInt(amount).toLocaleString("ja-JP") + "円";
