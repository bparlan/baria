// Collects free support signatures as public offchain attestations on EAS (Base). Sends no transaction.
import { signedPackage, supportRequest, toHex } from "./eas.js?v=31e489fb";

const $ = (id) => document.getElementById(id);

export function startSupport({ support, t, lang }) {
  const button = $("support-button");
  const status = $("support-status");
  const say = (text) => (status.textContent = text);
  const post = async (path, body) => {
    const res = await fetch(support.api + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`EAS answered ${res.status}`);
    return res.json();
  };

  let signed; // Addresses that signed this exact statement, newest first. Undefined until loaded.
  function render() {
    $("support-count").textContent = signed.length ? t.count.replace("{n}", new Intl.NumberFormat(lang).format(signed.length)) : t.none;
    // Only the last four characters, like the anonymous Safe signers.
    $("support-list").replaceChildren(
      ...signed.slice(0, 5).map(([address, time]) => {
        const li = document.createElement("li");
        const who = Object.assign(document.createElement("span"), { className: "mono", textContent: `…${address.slice(-4)}` });
        const when = new Date(time * 1000).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });
        li.append(who, Object.assign(document.createElement("span"), { textContent: when }));
        return li;
      }),
    );
  }

  async function load() {
    const query = `query($to: String!, $schema: String!) {
      attestations(take: 1000, orderBy: { timeCreated: desc }, where: { recipient: { equals: $to, mode: insensitive }, schemaId: { equals: $schema }, revoked: { equals: false } }) { attester timeCreated decodedDataJson }
    }`;
    const { data, errors } = await post("/graphql", { query, variables: { to: support.recipient, schema: support.schema } });
    if (errors) throw new Error(errors[0].message);
    const found = new Map();
    for (const a of data.attestations) {
      if (JSON.parse(a.decodedDataJson)[0]?.value?.value === support.statement) found.set(a.attester.toLowerCase(), a.timeCreated);
    }
    signed = [...found];
    render();
  }

  async function useBase(wallet) {
    const chainId = "0x" + support.domain.chainId.toString(16);
    if ((await wallet.request({ method: "eth_chainId" })) === chainId) return;
    try {
      await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
    } catch (error) {
      if (error.code !== 4902) throw error;
      const base = { chainId, chainName: "Base", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://mainnet.base.org"], blockExplorerUrls: ["https://basescan.org"] };
      await wallet.request({ method: "wallet_addEthereumChain", params: [base] });
    }
  }

  async function sign() {
    const wallet = window.ethereum;
    if (!wallet) return t.missing;
    say(t.waiting);
    const [address] = await wallet.request({ method: "eth_requestAccounts" });
    if (signed?.some(([a]) => a === address.toLowerCase())) return t.already;
    await useBase(wallet);
    const time = Math.floor(Date.now() / 1000);
    const request = supportRequest(support, time, toHex(crypto.getRandomValues(new Uint8Array(32))));
    const signature = await wallet.request({ method: "eth_signTypedData_v4", params: [address, JSON.stringify(request)] });
    const signedData = signedPackage(request, signature, address);
    say(t.saving);
    const saved = await post("/offchain/store", { filename: "baria-support.txt", textJson: JSON.stringify(signedData) });
    if (saved.error || !saved.offchainAttestationId) throw new Error(saved.error || "EAS did not confirm the signature");
    if (signed) {
      signed.unshift([address.toLowerCase(), time]);
      render();
    }
    return t.done;
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      say(await sign());
    } catch (error) {
      console.error("Support signature:", error);
      say(error.code === 4001 ? t.rejected : error.message === "unsupported-signature" ? t.unsupported : t.failed);
    }
    button.disabled = false;
  });
  load().catch((error) => {
    console.error("Supporters:", error);
    $("support-count").textContent = t.listFailed;
  });
}
