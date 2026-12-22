type AuthMessageProps = {
  searchParams: Promise<{ status?: string }>;
  page: "signup" | "login";
};

const signupMessages: Record<string, { text: string; tone: "error" | "success" }> = {
  name: { text: "Saisissez un nom entre 2 et 160 caractères.", tone: "error" },
  email: { text: "Saisissez une adresse e-mail valide.", tone: "error" },
  whatsapp: { text: "Saisissez un numéro WhatsApp valide avec 7 à 15 chiffres.", tone: "error" },
  password: { text: "Choisissez un mot de passe de 12 à 128 caractères.", tone: "error" },
  password_mismatch: { text: "Les deux mots de passe ne correspondent pas.", tone: "error" },
  configuration: { text: "L’authentification n’est pas encore configurée. Réessayez plus tard.", tone: "error" },
  "signup-error": { text: "La création du compte a échoué. Vérifiez vos informations ou connectez-vous si vous avez déjà un compte.", tone: "error" },
  "profile-error": { text: "Le compte a été créé, mais son espace n’a pas pu être préparé. Contactez l’assistance avant de recommencer.", tone: "error" },
  "check-email": { text: "Vérifiez votre boîte e-mail et confirmez votre adresse pour terminer l’inscription.", tone: "success" },
};

const loginMessages: Record<string, { text: string; tone: "error" | "success" }> = {
  invalid: { text: "Saisissez votre adresse e-mail et votre mot de passe.", tone: "error" },
  configuration: { text: "L’authentification n’est pas encore configurée. Réessayez plus tard.", tone: "error" },
  credentials: { text: "Identifiants incorrects ou adresse e-mail non confirmée.", tone: "error" },
  "profile-missing": { text: "Aucun espace propriétaire n’est associé à ce compte. Contactez l’assistance.", tone: "error" },
  forbidden: { text: "Ce compte n’a pas accès à l’espace propriétaire.", tone: "error" },
  inactive: { text: "Cet espace propriétaire est suspendu. Contactez l’assistance.", tone: "error" },
  "invalid-link": { text: "Ce lien de confirmation est invalide ou expiré. Recommencez la connexion ou l’inscription.", tone: "error" },
  "profile-error": { text: "Votre compte est confirmé, mais son espace n’a pas pu être préparé. Contactez l’assistance.", tone: "error" },
};

export async function AuthMessage({ searchParams, page }: AuthMessageProps) {
  const { status } = await searchParams;
  const messages = page === "signup" ? signupMessages : loginMessages;
  const message = status ? messages[status] : undefined;

  if (!message) {
    return null;
  }

  return (
    <p
      className={`auth-message auth-message-${message.tone}`}
      role={message.tone === "error" ? "alert" : "status"}
    >
      {message.text}
    </p>
  );
}
