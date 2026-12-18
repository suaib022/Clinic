// Product and hospital names. A hospital sets NEXT_PUBLIC_HOSPITAL_NAME (and optionally
// NEXT_PUBLIC_HOSPITAL_NAME_BN) to show its own name; the product name stays "Oushodh Clinic".
export const PRODUCT = 'Oushodh Clinic';
export const PRODUCT_BN = 'ঔষধ ক্লিনিক';
export const HOSPITAL_NAME = process.env.NEXT_PUBLIC_HOSPITAL_NAME || PRODUCT;
export const HOSPITAL_NAME_BN = process.env.NEXT_PUBLIC_HOSPITAL_NAME_BN || PRODUCT_BN;
