import { initiateSmartContractPlatformClient } from "@circle-fin/smart-contract-platform";

const scp = initiateSmartContractPlatformClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});

const id = "019f98ac-7ef9-7ea5-b41f-510a7eb78d18";
const res = await scp.getContract({ id });
console.log(JSON.stringify(res.data?.contract, null, 2));