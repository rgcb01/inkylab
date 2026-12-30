<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import { ISSUE_ORDER, type IssueKind } from "./publishCheck";
  import { publishCheckDialog } from "./publishCheckState.svelte";

  let open = $state(true);
  const groups = $derived(
    ISSUE_ORDER.map((kind) => ({
      kind,
      items: publishCheckDialog.issues.filter((i) => i.kind === kind),
    })).filter((g) => g.items.length),
  );
  const title = (kind: IssueKind) => m.publishCheck.kinds[kind];
</script>

<Dialog bind:open title={m.publishCheck.title} onclose={() => publishCheckDialog.close()}>
  <div class="check">
    {#if !groups.length}
      <p class="ok" role="status">{m.publishCheck.allGood}</p>
    {:else}
      <p class="summary" role="status">
        {m.publishCheck.summary(publishCheckDialog.issues.length)}
      </p>
      <div class="groups">
        {#each groups as g (g.kind)}
          <section aria-labelledby="check-{g.kind}">
            <h3 id="check-{g.kind}">{title(g.kind)} <span class="count">{g.items.length}</span></h3>
            <p class="why">{m.publishCheck.why[g.kind]}</p>
            <ul>
              {#each g.items as issue, i (`${issue.pos}-${i}`)}
                <li>
                  <span class="detail">{issue.detail || title(g.kind)}</span>
                  <Button
                    size="sm"
                    aria-label={`${m.publishCheck.go}: ${issue.detail || title(g.kind)}`}
                    onclick={() => publishCheckDialog.go(issue)}>{m.publishCheck.go}</Button
                  >
                </li>
              {/each}
            </ul>
          </section>
        {/each}
      </div>
    {/if}
    <div class="actions">
      <Button variant="primary" onclick={() => publishCheckDialog.close()}>{m.common.close}</Button>
    </div>
  </div>
</Dialog>

<style>
  .check {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(560px, 80vw);
  }
  .groups {
    max-height: min(60vh, 520px);
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  h3 {
    font-size: var(--font-size-md);
    margin: 0;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .count {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    font-weight: normal;
  }
  .why,
  .summary,
  .ok {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .ok {
    color: var(--text-primary);
    font-size: var(--font-size-md);
  }
  ul {
    list-style: none;
    margin: var(--space-1) 0 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-1) 0;
    border-bottom: 1px solid var(--border-subtle);
  }
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
