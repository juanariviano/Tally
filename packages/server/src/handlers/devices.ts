import { registerDeviceInputSchema, unregisterDeviceInputSchema, type CallableOutput } from "@tally/core";
import { withErrors } from "../lib/errors";
import { parseInput } from "../lib/validate";
import { assertAuth } from "../policies";
import { registerDevice, unregisterDevice } from "../services/devices";

export const registerDeviceHandler = withErrors("registerDevice", async (request): Promise<CallableOutput<"registerDevice">> => {
  const actor = assertAuth(request);
  const input = parseInput(registerDeviceInputSchema, request.data);
  return registerDevice(actor, input);
});

export const unregisterDeviceHandler = withErrors(
  "unregisterDevice",
  async (request): Promise<CallableOutput<"unregisterDevice">> => {
    const actor = assertAuth(request);
    const input = parseInput(unregisterDeviceInputSchema, request.data);
    return unregisterDevice(actor, input);
  },
);
