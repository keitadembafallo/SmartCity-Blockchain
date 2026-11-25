import { BrowserProvider, Contract, JsonRpcProvider } from "ethers";
import UrbanIssueRegistryArtifact from "../contracts/UrbanIssueRegistry.json";
import { CONTRACT_ADDRESS, LOCAL_CHAIN_ID, NETWORK_CONFIG } from "../contracts/config";

export const STATUSES = [
  "Signalé",
  "Affecté",
  "En cours",
  "Résolu",
  "Clôturé",
];

export function getErrorMessage(error: any): string {
  if (error?.code === "ACTION_REJECTED") {
    return "Transaction refusée dans MetaMask.";
  }
  return (
    error?.reason ||
    error?.shortMessage ||
    error?.message ||
    "Erreur inconnue."
  );
}

export async function connectWallet() {
  const ethereum = (window as Window & { ethereum?: any }).ethereum;

  if (!ethereum) {
    throw new Error("MetaMask n'est pas installé.");
  }

  const provider = new BrowserProvider(ethereum);

  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();

  if (Number(network.chainId) !== LOCAL_CHAIN_ID) {
    throw new Error(
      "Veuillez sélectionner le réseau Hardhat Local (Chain ID : 31337) dans MetaMask."
    );
  }

  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  return { provider, signer, address };
}

// Écriture : nécessite MetaMask (signature)
export async function getUrbanIssueRegistry() {
  const { signer } = await connectWallet();

  return new Contract(
    CONTRACT_ADDRESS,
    UrbanIssueRegistryArtifact.abi,
    signer
  );
}

// Lecture publique : aucun wallet nécessaire
function getReadContract() {
  const provider = new JsonRpcProvider(
    NETWORK_CONFIG.rpcUrls[0],
    LOCAL_CHAIN_ID,
    { staticNetwork: true }
  );

  return new Contract(
    CONTRACT_ADDRESS,
    UrbanIssueRegistryArtifact.abi,
    provider
  );
}

export async function getAllIssues() {
  const contract = getReadContract();

  const count = Number(await contract.getIssueCount());
  const issues = [];

  for (let i = 0; i < count; i++) {
    const issueId = await contract.getIssueIdAt(i);
    const issue = await contract.getIssue(issueId);

    const statusNumber = Number(issue.status);

    issues.push({
      issueId: issue.issueId,
      issueType: issue.issueType,
      location: issue.location,
      description: issue.description,
      reportDate: issue.reportDate,
      priority: issue.priority,
      reportedBy: issue.reportedBy,
      assignedTo: issue.assignedTo,
      status: STATUSES[statusNumber] ?? "Inconnu",
      statusNumber,
      creator: issue.creator,
    });
  }

  return issues;
}

export async function getIssueHistory(issueId: string) {
  const contract = getReadContract();
  const history = await contract.getHistory(issueId);

  return history.map((entry: any) => {
    const statusNumber = Number(entry.status);

    return {
      action: entry.action,
      comment: entry.comment,
      assignedTeam: entry.assignedTeam,
      status: STATUSES[statusNumber] ?? "Inconnu",
      timestamp: new Date(Number(entry.timestamp) * 1000),
      actor: entry.actor,
    };
  });
}

// Activité récente : lue depuis les événements HistoryRecorded
export async function getRecentActivity(limit = 5) {
  const contract = getReadContract();
  const events = await contract.queryFilter(
    contract.filters.HistoryRecorded(),
    0
  );

  return events
    .slice(-limit)
    .reverse()
    .map((e: any) => ({
      issueId: e.args.issueId as string,
      action: e.args.action as string,
      actor: e.args.actor as string,
      timestamp: new Date(Number(e.args.timestamp) * 1000),
    }));
}

export async function createIssue(data: {
  issueId: string;
  issueType: string;
  location: string;
  description: string;
  reportDate: string;
  priority: string;
  reportedBy: string;
}) {
  const contract = await getUrbanIssueRegistry();

  const transaction = await contract.createIssue(
    data.issueId,
    data.issueType,
    data.location,
    data.description,
    data.reportDate,
    data.priority,
    data.reportedBy
  );

  await transaction.wait();

  return transaction;
}

export async function assignTeam(
  issueId: string,
  team: string,
  comment: string
) {
  const contract = await getUrbanIssueRegistry();
  const tx = await contract.assignTeam(issueId, team, comment);
  await tx.wait();
}

export async function updateStatus(
  issueId: string,
  newStatus: number,
  comment: string
) {
  const contract = await getUrbanIssueRegistry();
  const tx = await contract.updateStatus(issueId, newStatus, comment);
  await tx.wait();
}
