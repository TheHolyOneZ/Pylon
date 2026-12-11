import { useCallback, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ShieldAlert, ShieldQuestion } from "lucide-react";
import { Button, Callout, Modal, ModalBody, ModalFooter } from "../ui/primitives";
import { HostKeyVerification, ConnectionInfo } from "../../types";
import { useConnectionStore } from "../../stores/connectionStore";
import type { AuthArgs } from "../../lib/tauri";
import { errMsg } from "../../lib/format";

type Kind = "unknown" | "changed" | "other_type";

interface Props {
  host: string;
  port: number;
  fingerprint: string;
  oldFingerprint?: string | null;
  keyType: string;
  knownTypes?: string[];
  kind: Kind;
  busy?: boolean;
  error?: string | null;
  onAccept: (permanent: boolean) => void;
  onReject: () => void;
}

function keyFile(keyType: string) {
  if (keyType.includes("ed25519")) return "ed25519";
  if (keyType.startsWith("ecdsa")) return "ecdsa";
  if (keyType.includes("rsa")) return "rsa";
  return "*";
}

function Fingerprint({ label, value, tone }: { label: string; value: string; tone?: "old" | "new" }) {
  return (
    <div className="rounded-md bg-sunken px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--line-1)]">
      <div className="mb-1 text-2xs font-medium text-fg-3">{label}</div>
      <code className={`selectable block break-all font-mono text-xs leading-relaxed ${tone === "old" ? "text-fg-3 line-through" : "text-fg"}`}>{value}</code>
    </div>
  );
}

export function HostKeyModal({ host, port, fingerprint, oldFingerprint, keyType, knownTypes = [], kind, busy, error, onAccept, onReject }: Props) {
  const target = port === 22 ? host : `${host}:${port}`;
  const changed = kind === "changed";
  const other = kind === "other_type";
  const check = (
    <code className="rounded-xs bg-raised px-1 font-mono text-xs">ssh-keygen -lf /etc/ssh/ssh_host_{keyFile(keyType)}_key.pub</code>
  );
  const title = changed ? `Replace the saved key for ${target}?` : other ? `Trust a new key type from ${target}?` : `Trust ${target}?`;
  return (
    <Modal
      onClose={onReject}
      width={520}
      icon={changed ? <ShieldAlert size={16} className="text-danger" /> : other ? <ShieldAlert size={16} className="text-warn" /> : <ShieldQuestion size={16} className="text-fg-3" />}
      title={title}
      subtitle={changed ? "The key does not match the one in known_hosts." : other ? "You trust this server already, but under a different key type." : "Pylon has not seen this server before."}
    >
      <ModalBody className="space-y-3">
        {changed ? (
          <Callout tone="danger">
            The host key for <strong className="font-semibold">{target}</strong> is different from the one saved in known_hosts. That happens when a server
            is reinstalled, and also when someone is intercepting the connection. Only continue if you know why the key changed.
          </Callout>
        ) : other ? (
          <Callout tone="warn">
            known_hosts has a <strong className="font-semibold">{knownTypes.join(", ") || "different"}</strong> key for <strong className="font-semibold">{target}</strong>,
            and the server now shows a <strong className="font-semibold">{keyType}</strong> key. Servers can offer several key types, but someone in the middle can
            also offer one you haven't saved. Check this fingerprint on the server with {check} before you trust it.
          </Callout>
        ) : (
          <p className="text-sm leading-relaxed text-fg-2">
            Compare the fingerprint below with the one from the server's administrator, or run {check} on the server.
          </p>
        )}
        {changed && oldFingerprint && <Fingerprint label="Saved key" value={oldFingerprint} tone="old" />}
        <Fingerprint label={`${keyType} fingerprint${changed ? ", shown now" : ""}`} value={fingerprint} />
        {error && <Callout tone="danger">{error}</Callout>}
      </ModalBody>
      <ModalFooter>
        <Button variant="quiet" onClick={onReject} disabled={busy} data-autofocus={changed || other ? true : undefined}>Cancel</Button>
        <Button variant={changed ? "danger" : "secondary"} onClick={() => onAccept(false)} loading={busy} title="Connect this time without saving the key">
          Connect once
        </Button>
        <Button
          variant={changed ? "danger" : "primary"}
          onClick={() => onAccept(true)}
          disabled={busy}
          data-autofocus={changed || other ? undefined : true}
          className={changed ? "bg-danger/10" : ""}
        >
          {changed ? "Replace saved key" : other ? "Save this key too" : "Trust and connect"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

type Target = { credentialId: string } | { quick: AuthArgs & { label: string } };

export function useHostKeyFlow() {
  const [state, setState] = useState<{ v: HostKeyVerification; target: Target } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolver = useRef<((info: ConnectionInfo | null) => void) | null>(null);

  const prompt = useCallback((v: HostKeyVerification, target: Target) => {
    setError(null);
    setState({ v, target });
    return new Promise<ConnectionInfo | null>((resolve) => { resolver.current = resolve; });
  }, []);

  const finish = (info: ConnectionInfo | null) => {
    resolver.current?.(info);
    resolver.current = null;
    setState(null);
  };

  async function accept(permanent: boolean) {
    if (!state) return;
    setBusy(true);
    setError(null);
    try {
      const store = useConnectionStore.getState();
      const info = "credentialId" in state.target
        ? await store.acceptVault(state.target.credentialId, state.v.fingerprint, permanent)
        : await store.acceptQuick(state.target.quick, state.v.fingerprint, permanent);
      finish(info);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const element = (
    <AnimatePresence>
      {state && (
        <HostKeyModal
          key="hostkey"
          host={state.v.host}
          port={state.v.port}
          fingerprint={state.v.fingerprint}
          oldFingerprint={state.v.old_fingerprint}
          keyType={state.v.key_type}
          knownTypes={state.v.known_types}
          kind={state.v.status === "changed" ? "changed" : state.v.status === "other_type" ? "other_type" : "unknown"}
          busy={busy}
          error={error}
          onAccept={accept}
          onReject={() => finish(null)}
        />
      )}
    </AnimatePresence>
  );

  return { prompt, element, open: !!state };
}
