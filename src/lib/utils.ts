
export function formatCustomerName(firstName: string | null | undefined, lastName: string | null | undefined): string {
  const fName = firstName?.trim();
  const lName = lastName?.trim();

  if (!fName && !lName) return "Missing Name";
  if (!fName) return lName!;
  if (!lName) return fName;
  
  return `${fName} ${lName}`;
}

export function isEmpty(val: string | null | undefined): boolean {
  return !val || val.trim().length === 0;
}

export function formatPhoneNumber(phoneNumber: string | null | undefined): string {
  if (isEmpty(phoneNumber)) return "";
  
  // Remove all non-numeric characters except 'x' for extensions
  const cleaned = phoneNumber!.toLowerCase().replace(/[^\d|x]/g, "");
  
  // Handle extensions
  let mainNumber = cleaned;
  let extension = "";
  if (cleaned.includes("x")) {
    [mainNumber, extension] = cleaned.split("x");
  }

  // Format the main number
  let formatted = mainNumber;
  if (mainNumber.length === 10) {
    formatted = `(${mainNumber.slice(0, 3)}) ${mainNumber.slice(3, 6)}-${mainNumber.slice(6)}`;
  } else if (mainNumber.length === 7) {
    formatted = `${mainNumber.slice(0, 3)}-${mainNumber.slice(3)}`;
  } else if (mainNumber.length === 11 && mainNumber.startsWith("1")) {
    formatted = `+1 (${mainNumber.slice(1, 4)}) ${mainNumber.slice(4, 7)}-${mainNumber.slice(7)}`;
  } else {
    // If we can't figure it out, just return the original trimmed string
    return phoneNumber!.trim();
  }

  return extension ? `${formatted} ext. ${extension}` : formatted;
}
