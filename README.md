# UrbanChain – Smart City & Blockchain

DApp de gestion des signalements urbains : un citoyen déclare un problème, la municipalité l'affecte à une équipe et suit son traitement, chaque action est tracée sur la blockchain.

## Technologies
- Solidity ^0.8.34, Hardhat 3 (WSL)
- React + Vite + TypeScript
- ethers.js, MetaMask
- SheetJS (xlsx) pour l'import Excel

## Fonctionnalités
- Création d'un signalement (identifiant unique)
- Consultation des signalements et du tableau de bord
- Affectation d'une équipe (municipalité uniquement)
- Statuts : Reported → Assigned → InProgress → Resolved → Closed
- Historique complet (date, statut, équipe, commentaire, adresse de l'acteur)
- Import Excel/CSV : aperçu, validation, sélection, enregistrement
- Événements Solidity : IssueCreated, TeamAssigned, StatusUpdated, HistoryRecorded

## Installation
```bash
git clone <url-du-depot>
cd SmartCity-Blockchain
npm install
cd frontend && npm install && cd ..
```

## Lancement (3 terminaux)
1. Nœud local :
```bash
npx hardhat node
```
2. Déploiement :
```bash
npx hardhat ignition deploy ignition/modules/UrbanIssueRegistry.ts --network localhost
```
3. Interface :
```bash
cd frontend && npm run dev
```
Ouvrir http://localhost:5173

## Configuration MetaMask
- Réseau : Hardhat Local, RPC `http://127.0.0.1:8545`, Chain ID `31337`, symbole ETH
- Importer le compte n°0 affiché par `npx hardhat node` : c'est le compte **municipalité** (clé de test uniquement)
- Après chaque redémarrage du nœud : Paramètres > Outils pour les développeurs > effacer les données de l'onglet d'activité

## Tests
```bash
npx hardhat test
```

## Adresse du smart contract
Réseau Hardhat local (31337) : `0x5FbDB2315678afecb367f032d93F642f64180aa3`

## Import Excel
Fichier de test : `urban_issues.xlsx` (8 lignes, dont 2 invalides pour démontrer la validation).
Colonnes : issueId, issueType, location, description, reportDate (AAAA-MM-JJ), priority, reportedBy, assignedTo, status.
Les colonnes assignedTo et status sont lues mais ignorées : tout signalement importé démarre en « Reported ».

## Sécurité
- Données fictives uniquement, aucune donnée personnelle sur la blockchain
- Aucune clé privée dans le frontend
- Seule l'adresse qui a déployé le contrat (municipalité) peut affecter une équipe et changer les statuts

## Livrables
- Contrat : `contracts/UrbanIssueRegistry.sol`
- Tests : `test/UrbanIssueRegistry.ts`
- Frontend : `frontend/`
- Excel de test : `urban_issues.xlsx`
- Captures d'écran : `screenshots/`
- Vidéo de démonstration : à compléter
