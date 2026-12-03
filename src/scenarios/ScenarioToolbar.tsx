/**
 * The scenario toolbar: a small panel that lists the scenarios and switches
 * between them.
 */

import { ChevronDownIcon, FlaskConicalIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "../ui/components/badge.js";
import { Button } from "../ui/components/button.js";
import { Card } from "../ui/components/card.js";
import { cn } from "../ui/lib/utils.js";
import { useScenario } from "./ScenarioProvider.js";
import { readScenarioParam, SCENARIO_PARAM } from "./url.js";

/** The corner of the window that holds the toolbar. */
export type ScenarioToolbarPosition = "bottom-right" | "bottom-left" | "top-right" | "top-left";

/** The props of `<ScenarioToolbar>`. */
export interface ScenarioToolbarProps {
  /** The corner of the window that holds the toolbar. The default is `bottom-right`. */
  readonly position?: ScenarioToolbarPosition;
  /** If `true`, the toolbar starts open. The default is `false`: only a small button shows. */
  readonly defaultOpen?: boolean;
  readonly className?: string;
}

const POSITIONS: Record<ScenarioToolbarPosition, string> = {
  "bottom-right": "right-4 bottom-4 items-end",
  "bottom-left": "bottom-4 left-4 items-start",
  "top-right": "top-4 right-4 items-end",
  "top-left": "top-4 left-4 items-start",
};

/**
 * Show a small panel that lists the scenarios. A click on a scenario makes it
 * active with no reload. The reset button restores the data of the active scenario.
 *
 * The panel floats in a corner of the window. It starts closed, so it does not
 * cover the prototype. The default entry shows it if the prototype has a
 * `scenarios/` directory, except in a build with `--no-toolbar`. A prototype with
 * its own entry puts it in a `<ScenarioProvider>`.
 */
export function ScenarioToolbar({ position = "bottom-right", defaultOpen = false, className }: ScenarioToolbarProps) {
  const { scenario, scenarios, select, reset } = useScenario();
  const [open, setOpen] = useState(defaultOpen);
  const [unknownParam, setUnknownParam] = useState(() => {
    const param = readScenarioParam();
    return param !== null && !scenarios.some((item) => item.name === param) ? param : null;
  });

  return (
    <div
      data-rapido-toolbar=""
      className={cn("fixed z-[2147483000] flex max-w-[calc(100vw-2rem)] flex-col gap-2", POSITIONS[position], className)}
    >
      {open && (
        <Card
          id="rapido-scenario-toolbar"
          role="region"
          aria-label="Scenarios"
          className="max-h-[70vh] w-72 max-w-full gap-3 overflow-y-auto py-3 text-sm"
        >
          <div className="flex items-center justify-between px-3">
            <span className="font-semibold">Scenarios</span>
            <Button variant="outline" size="xs" onClick={reset} title="Restore the data of the active scenario">
              <RotateCcwIcon />
              Reset data
            </Button>
          </div>
          {unknownParam !== null && (
            <p role="status" className="mx-3 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
              No scenario has the name &quot;{unknownParam}&quot; from ?{SCENARIO_PARAM}=. The default scenario shows.
            </p>
          )}
          <ul className="flex flex-col gap-1 px-2">
            {scenarios.map((item) => {
              const isActive = item.name === scenario.name;
              return (
                <li key={item.name}>
                  <button
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => {
                      setUnknownParam(null);
                      select(item.name);
                    }}
                    className={cn(
                      "flex w-full flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      isActive && "bg-accent",
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-2 font-medium">
                      {item.name}
                      {isActive && <Badge variant="secondary">Active</Badge>}
                    </span>
                    {item.description !== undefined && (
                      <span className="text-xs text-muted-foreground">{item.description}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <Button
        variant="outline"
        size="sm"
        className="shadow-md"
        aria-expanded={open}
        aria-controls={open ? "rapido-scenario-toolbar" : undefined}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        {open ? <ChevronDownIcon /> : <FlaskConicalIcon />}
        <span className="max-w-48 truncate">Scenario: {scenario.name}</span>
      </Button>
    </div>
  );
}
