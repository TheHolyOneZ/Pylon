import { useState } from "react";
import { useConnectionStore } from "../../stores/connectionStore";
import { useUiStore } from "../../stores/uiStore";
import { SavedServer } from "../../stores/serverStore";
import { toast } from "../../stores/toastStore";
import { errMsg } from "../../lib/format";
import { Credential } from "../../types";
import { useHostKeyFlow } from "../modals/HostKeyModal";

function showFiles() {
  const ui = useUiStore.getState();
  if (ui.activeTab !== "terminal") ui.setActiveTab("files");
}

export function liveSessionFor(server: Pick<SavedServer, "host" | "port" | "username">) {
  return useConnectionStore.getState().connections.find((c) => c.host === server.host && c.port === server.port && c.username === server.username);
}

export function liveSessionForCredential(credentialId: string) {
  return Object.entries(useConnectionStore.getState().credentialIdBySession).find(([, c]) => c === credentialId)?.[0];
}

export function useOpenConnection() {
  const [busyCred, setBusyCred] = useState<string | null>(null);
  const hostKey = useHostKeyFlow();

  function openServer(server: SavedServer) {
    const live = liveSessionFor(server);
    if (live) {
      useConnectionStore.getState().setActiveSession(live.id);
      showFiles();
    } else useUiStore.getState().setConnectModal(true, server);
  }

  async function openCredential(cred: Credential) {
    const store = useConnectionStore.getState();
    const liveId = liveSessionForCredential(cred.id);
    if (liveId) {
      store.setActiveSession(liveId);
      showFiles();
      return;
    }
    setBusyCred(cred.id);
    try {
      const r = await store.connectVault(cred.id);
      if (r.kind === "host_key") await hostKey.prompt(r.verification, { credentialId: cred.id });
      showFiles();
    } catch (e) {
      toast.error(`Couldn't connect to ${cred.label}`, errMsg(e));
    } finally {
      setBusyCred(null);
    }
  }

  return { openServer, openCredential, busyCred, hostKeyElement: hostKey.element };
}
