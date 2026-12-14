"use server";

import {
  listCampoOsDriveFiles,
  type CampoOsDriveListing,
} from "@/lib/campo-data";

/** Carrega a pasta Drive da OS depois da tela — não bloqueia o primeiro paint. */
export async function loadOsDriveListingAction(
  osNumber: string,
): Promise<CampoOsDriveListing> {
  return listCampoOsDriveFiles(osNumber.trim());
}
