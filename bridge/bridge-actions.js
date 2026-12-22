// The actions this companion site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site's network, the bridge loads it in a hidden frame on this site's origin,
// which has no page. Only the names in the manifest's "actions.agentTools" reach a
// partner's agents.
//
// ToneAge Agent reads only from site-content.json, a snapshot of the public ToneAge
// pages, with no visitor data and no writes. Every read returns what the public pages
// already show, so every site may call both reads ("Share reads" in references/linking.md).
// The reads run here on this site's origin and fetch this site's own snapshot; they never
// see a visitor's page, answers or identity.
import { ContentActions } from "../content-actions.js";

/**
 * Shares the companion's two snapshot reads with the partner sites that call its network.
 *
 * The page registers the same two actions from content-actions.js, local-only; this module
 * registers them again with availability "bridge", so a partner's agents get them when
 * they run this network on the partner's page.
 */
class BridgeActions {
  /**
   * Every site on the web. Both reads return only the public ToneAge page snapshot, so
   * any site may call them. A site that calls this network gets nothing else: there are
   * no writes, and no action touches a visitor's page or data.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the two shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   * :return: A promise that resolves when both actions are registered.
   */
  static async registerActions(actions) {
    const snapshot = await ContentActions.load();
    const collections = Object.keys(snapshot.records || {});
    for (const definition of [ContentActions.searchAction(), ContentActions.recordsAction(collections)]) {
      actions.register({
        ...definition,
        effect: "read",
        availability: "bridge",
        callerOrigins: BridgeActions.EVERY_SITE,
      });
    }
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
