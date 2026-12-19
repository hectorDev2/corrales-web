import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database.types";

export type JobApplication = Database["public"]["Tables"]["job_applications"]["Row"];

export async function getJobApplications(): Promise<JobApplication[]> {
  // shortcut: solo las 200 más recientes; paginar cuando haya más.
  const { data, error } = await supabase
    .from("job_applications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) throw error;
  return data;
}

export async function getResumeUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("job-applications-cv").createSignedUrl(path, 60);

  if (error) throw error;
  return data.signedUrl;
}

export function whatsappApplicantHref(phone: string, name: string): string {
  const digits = phone.replace(/\D/g, "");
  // Un número de 9 dígitos es un celular peruano sin código de país.
  const number = digits.length === 9 ? `51${digits}` : digits;
  const message = `Hola ${name}, te escribimos de Pollería Corrales por tu postulación.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
