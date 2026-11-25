import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const UrbanIssueRegistryModule = buildModule(
  "UrbanIssueRegistryModule",
  (m) => {
    const urbanIssueRegistry = m.contract("UrbanIssueRegistry");

    return { urbanIssueRegistry };
  }
);

export default UrbanIssueRegistryModule;
