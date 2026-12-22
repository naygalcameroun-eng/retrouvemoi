export const OWNER_OBJECT_TYPE_OPTIONS = [
  { value: "CNI", label: "Carte nationale d’identité" },
  { value: "PASSPORT", label: "Passeport" },
  { value: "STUDENT_CARD", label: "Carte d’étudiant" },
  { value: "VEHICLE_DOCUMENTS", label: "Documents du véhicule" },
  { value: "HELMET", label: "Casque" },
  { value: "PHONE", label: "Téléphone" },
  { value: "SUITCASE", label: "Valise" },
  { value: "KEYS", label: "Clés" },
  { value: "COMPUTER", label: "Ordinateur" },
  { value: "OTHER", label: "Autre objet" },
] as const;

type OwnerObjectType = (typeof OWNER_OBJECT_TYPE_OPTIONS)[number]["value"];

export function getOwnerObjectTypeLabel(value: string | null): string {
  return OWNER_OBJECT_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? "Type non précisé";
}

export type OwnerBadgeValidation =
  | {
      ok: true;
      value: {
        objectType: OwnerObjectType | null;
        objectLabel: string | null;
        secretDetail: string | null;
      };
    }
  | { ok: false; reason: "object-type" | "object-label" | "object-detail" };

export function validateOwnerBadgeDetails(input: {
  objectType: unknown;
  objectLabel: unknown;
  secretDetail: unknown;
}): OwnerBadgeValidation {
  const typeValue = typeof input.objectType === "string" ? input.objectType : "";
  const objectType =
    typeValue === ""
      ? null
      : OWNER_OBJECT_TYPE_OPTIONS.find((option) => option.value === typeValue)?.value;

  if (typeValue !== "" && !objectType) {
    return { ok: false, reason: "object-type" };
  }

  const label = typeof input.objectLabel === "string" ? input.objectLabel.trim() : "";
  if (label.length > 120) {
    return { ok: false, reason: "object-label" };
  }

  const detail = typeof input.secretDetail === "string" ? input.secretDetail.trim() : "";
  if (detail.length > 500) {
    return { ok: false, reason: "object-detail" };
  }

  return {
    ok: true,
    value: {
      objectType: objectType ?? null,
      objectLabel: label || null,
      secretDetail: detail || null,
    },
  };
}
