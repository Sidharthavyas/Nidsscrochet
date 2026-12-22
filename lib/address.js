// lib/address.js
// Indian delivery address: separate checkout fields, stored both separately and
// as the one-line `address` that emails, the admin and saved profiles read.

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];

export const isValidPincode = (value) => /^[1-9]\d{5}$/.test(String(value || ''));

export function formatIndianAddress({ addressLine, city, state, pincode }) {
  const line = String(addressLine || '').trim().replace(/[\s,]+$/, '');
  return [line, String(city || '').trim(), [state, pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}

/**
 * Splits a saved one-line address back into fields. Addresses saved before the
 * fields existed are free text: they stay whole in the first field.
 */
export function splitIndianAddress(value) {
  const text = String(value || '').trim();
  const match = /^([\s\S]+), ([^,]+), ([^,]+) ([1-9]\d{5})$/.exec(text);
  if (match && INDIAN_STATES.includes(match[3])) {
    return { addressLine: match[1], city: match[2], state: match[3], pincode: match[4] };
  }
  return { addressLine: text, city: '', state: '', pincode: '' };
}
