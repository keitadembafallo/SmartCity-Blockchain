
import { describe, it } from "mocha";
import { expect } from "chai";
import { network } from "hardhat";

async function deployRegistry() {
  const { ethers } = await network.connect();

  const registry = await ethers.deployContract("UrbanIssueRegistry");
  await registry.waitForDeployment();

  const [municipalite, citoyen, autreUtilisateur] =
    await ethers.getSigners();

  return {
    registry,
    ethers,
    municipalite,
    citoyen,
    autreUtilisateur,
  };
}

async function creerSignalement(registry: any, citoyen: any) {
  return registry.connect(citoyen).createIssue(
    "CITY-2026-001",
    "StreetLight",
    "Avenue Mohammed V",
    "Streetlight not working",
    "2026-11-19",
    "High",
    "Citizen01"
  );
}

describe("UrbanIssueRegistry - Gestion des signalements urbains", function () {

  it("Devrait déployer le contrat avec la bonne adresse municipale", async function () {
    const { registry, municipalite } = await deployRegistry();

    expect(await registry.municipality()).to.equal(municipalite.address);
  });

  it("Devrait permettre la création d'un signalement", async function () {
    const { registry, citoyen } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    const signalement = await registry.getIssue("CITY-2026-001");

    expect(signalement.issueId).to.equal("CITY-2026-001");
    expect(signalement.issueType).to.equal("StreetLight");
    expect(signalement.location).to.equal("Avenue Mohammed V");
    expect(Number(signalement.status)).to.equal(0);
    expect(signalement.exists).to.equal(true);
  });

  it("Devrait refuser la création de deux signalements avec le même identifiant", async function () {
    const { registry, citoyen } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await expect(
      creerSignalement(registry, citoyen)
    ).to.be.revertedWith("Issue ID already exists");
  });

  it("Devrait refuser un signalement sans identifiant", async function () {
    const { registry, citoyen } = await deployRegistry();

    await expect(
      registry.connect(citoyen).createIssue(
        "",
        "StreetLight",
        "Avenue Mohammed V",
        "Streetlight not working",
        "2026-11-19",
        "High",
        "Citizen01"
      )
    ).to.be.revertedWith("Issue ID required");
  });

  it("Devrait permettre à la municipalité d'affecter une équipe", async function () {
    const { registry, citoyen } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await registry.assignTeam(
      "CITY-2026-001",
      "UrbanTeam01",
      "Équipe technique affectée au signalement"
    );

    const signalement = await registry.getIssue("CITY-2026-001");

    expect(signalement.assignedTo).to.equal("UrbanTeam01");
    expect(Number(signalement.status)).to.equal(1);
  });

  it("Devrait empêcher un utilisateur non autorisé d'affecter une équipe", async function () {
    const { registry, citoyen, autreUtilisateur } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await expect(
      registry.connect(autreUtilisateur).assignTeam(
        "CITY-2026-001",
        "UrbanTeam01",
        "Tentative d'affectation non autorisée"
      )
    ).to.be.revertedWith(
      "Only municipality can perform this action"
    );
  });

  it("Devrait permettre la mise à jour du statut d'un signalement", async function () {
    const { registry, citoyen } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await registry.assignTeam(
      "CITY-2026-001",
      "UrbanTeam01",
      "Équipe affectée"
    );

    await registry.updateStatus(
      "CITY-2026-001",
      2,
      "Début de l'intervention technique"
    );

    const signalement = await registry.getIssue("CITY-2026-001");

    expect(Number(signalement.status)).to.equal(2);
  });

  it("Devrait refuser une transition de statut non autorisée", async function () {
    const { registry, citoyen } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await expect(
      registry.updateStatus(
        "CITY-2026-001",
        3,
        "Tentative de passage direct à la résolution"
      )
    ).to.be.revertedWith("Invalid status transition");
  });

  it("Devrait empêcher un utilisateur non autorisé de modifier le statut", async function () {
    const { registry, citoyen, autreUtilisateur } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await expect(
      registry.connect(autreUtilisateur).updateStatus(
        "CITY-2026-001",
        1,
        "Tentative de modification non autorisée"
      )
    ).to.be.revertedWith(
      "Only municipality can perform this action"
    );
  });

  it("Devrait conserver l'historique complet des interventions", async function () {
    const { registry, citoyen, municipalite } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    await registry.assignTeam(
      "CITY-2026-001",
      "UrbanTeam01",
      "Équipe technique affectée"
    );

    await registry.updateStatus(
      "CITY-2026-001",
      2,
      "Intervention commencée"
    );

    const historique = await registry.getHistory("CITY-2026-001");

    expect(historique.length).to.equal(3);

    expect(historique[0].action).to.equal("CREATED");
    expect(historique[1].action).to.equal("TEAM_ASSIGNED");
    expect(historique[2].action).to.equal("STATUS_UPDATED");

    expect(historique[0].actor).to.equal(citoyen.address);
    expect(historique[1].actor).to.equal(municipalite.address);
    expect(historique[2].actor).to.equal(municipalite.address);
  });

  it("Devrait retourner le nombre exact de signalements", async function () {
    const { registry, citoyen } = await deployRegistry();

    await creerSignalement(registry, citoyen);

    expect(await registry.getIssueCount()).to.equal(1);
    expect(await registry.getIssueIdAt(0)).to.equal("CITY-2026-001");
  });

  it("Devrait émettre un événement lors de la création d'un signalement", async function () {
    const { registry, citoyen } = await deployRegistry();

    await expect(creerSignalement(registry, citoyen))
      .to.emit(registry, "IssueCreated");
  });

});
