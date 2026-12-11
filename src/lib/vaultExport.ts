import * as api from "./tauri";
import { useServerStore } from "../stores/serverStore";
import { toast } from "../stores/toastStore";
import { errMsg } from "./format";
import type { Credential } from "../types";

type Confirm = (options: { title?: string; message: string; confirmLabel?: string }) => Promise<boolean>;

export const isKeyText = (key: string) => key.includes("\n") || key.trimStart().startsWith("-----BEGIN");

const PLAIN = "Sidebar servers are kept in Pylon's local storage without encryption.";

function explain(cred: Credential) {
  if (cred.auth_type === "password") return `${PLAIN} The password is copied and stored there in plain text, so you can connect without unlocking ZVault. The ZVault entry stays as it is.`;
  if (cred.auth_type === "agent") return `${PLAIN} This server uses your SSH agent, so no secret is copied. The ZVault entry stays as it is.`;
  return `${PLAIN} A key file path is copied. Key text pasted into ZVault and the key passphrase are not, you enter those when you connect. The ZVault entry stays as it is.`;
}

export async function copyCredentialToSidebar(cred: Credential, confirm: Confirm) {
  const store = useServerStore.getState();
  const existing = store.servers.find((s) => s.host === cred.host && s.port === cred.port && s.username === cred.username);
  const ok = await confirm({
    title: existing ? `Replace “${existing.label}” in the sidebar?` : `Copy “${cred.label}” to the sidebar?`,
    message: explain(cred),
    confirmLabel: "Copy to sidebar",
  });
  if (!ok) return false;
  try {
    const secret = cred.auth_type === "agent" ? null : await api.vaultCredentialSecret(cred.id);
    const key = secret?.private_key?.trim() ?? "";
    const keyPath = cred.auth_type === "private_key" && key && !isKeyText(key) ? key : undefined;
    store.save({
      id: existing?.id ?? crypto.randomUUID(),
      label: cred.label,
      host: cred.host,
      port: cred.port,
      username: cred.username,
      authType: cred.auth_type === "password" ? "password" : cred.auth_type === "agent" ? "agent" : "key",
      keyPath,
      savedPassword: cred.auth_type === "password" ? secret?.password ?? undefined : undefined,
      lastConnected: existing?.lastConnected,
    });
    const note = cred.auth_type === "private_key" && !keyPath
      ? "The key stays in ZVault. Choose a key file when you connect from the sidebar."
      : "Click it under Servers to connect without ZVault.";
    toast.success(`“${cred.label}” is in the sidebar`, note);
    return true;
  } catch (e) {
    toast.error(`Couldn't copy “${cred.label}”`, errMsg(e));
    return false;
  }
}
