export type OwnerIdentity = {
  name: string;
  email: string;
  whatsapp: string;
};

export type OwnerRegistration = OwnerIdentity & {
  password: string;
};

export type OwnerContact = {
  name: string;
  whatsapp: string;
};

export type OwnerContactValidation =
  | { ok: true; value: OwnerContact }
  | { ok: false; reason: "name" | "whatsapp" };

export type OwnerIdentityValidation =
  | { ok: true; value: OwnerIdentity }
  | { ok: false; reason: "name" | "email" | "whatsapp" };

export type OwnerRegistrationValidation =
  | { ok: true; value: OwnerRegistration }
  | { ok: false; reason: "name" | "email" | "whatsapp" | "password" | "password_mismatch" };

export function validateOwnerContact(input: {
  name: unknown;
  whatsapp: unknown;
}): OwnerContactValidation {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phoneInput = typeof input.whatsapp === "string" ? input.whatsapp.trim() : "";
  const whatsapp = phoneInput.replace(/[()\s.-]/g, "");

  if (name.length < 2 || name.length > 160) {
    return { ok: false, reason: "name" };
  }

  if (!/^\+?\d{7,15}$/.test(whatsapp) || whatsapp.length > 32) {
    return { ok: false, reason: "whatsapp" };
  }

  return { ok: true, value: { name, whatsapp } };
}

export function validateOwnerIdentity(input: {
  name: unknown;
  email: unknown;
  whatsapp: unknown;
}): OwnerIdentityValidation {
  const contact = validateOwnerContact(input);
  if (!contact.ok) {
    return contact;
  }

  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";

  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, reason: "email" };
  }

  return { ok: true, value: { ...contact.value, email } };
}

export function validateOwnerRegistration(input: {
  name: unknown;
  email: unknown;
  whatsapp: unknown;
  password: unknown;
  passwordConfirmation: unknown;
}): OwnerRegistrationValidation {
  const identity = validateOwnerIdentity(input);
  if (!identity.ok) {
    return identity;
  }

  const password = typeof input.password === "string" ? input.password : "";
  const passwordConfirmation =
    typeof input.passwordConfirmation === "string" ? input.passwordConfirmation : "";

  if (password.length < 12 || password.length > 128) {
    return { ok: false, reason: "password" };
  }

  if (password !== passwordConfirmation) {
    return { ok: false, reason: "password_mismatch" };
  }

  return { ok: true, value: { ...identity.value, password } };
}
