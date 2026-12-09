import files from "./.generated/share-files.json" with { type: "json" };
import { handleRequest } from "./index.js";
import { sharePolicy } from "./share.js";

const policy = sharePolicy(files);
export default {
  fetch(request, env) {
    return handleRequest(request, env, policy);
  },
};
