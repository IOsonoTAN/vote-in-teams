"use client";

import { Bar, BarChart, CartesianGrid, Pie, PieChart, XAxis, YAxis } from "recharts";
import { BarChart3, Users } from "lucide-react";
import { CountUp } from "@/components/count-up";
import { VoterAvatars } from "@/components/voter-avatars";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatVoteDate } from "@/lib/dates";
import type { Results } from "@/lib/queries";

const PALETTE_SIZE = 8;

const barConfig = { votes: { label: "Votes" } } satisfies ChartConfig;
const pieConfig = { votes: { label: "Votes" } } satisfies ChartConfig;

function paletteColor(index: number) {
  return `var(--chart-${(index % PALETTE_SIZE) + 1})`;
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed px-4 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

type ResultsOverviewProps = {
  results: Results;
  optionsEnabled: boolean;
  optionsLabel: string;
};

export function ResultsOverview({ results, optionsEnabled, optionsLabel }: ResultsOverviewProps) {
  const { voters, invited, dates, options } = results;
  const maxDateCount = Math.max(0, ...dates.map((item) => item.count));
  const totalDateVotes = dates.reduce((sum, item) => sum + item.count, 0);
  const dateData = dates.map((item) => {
    const { weekday, label } = formatVoteDate(item.date);
    return {
      day: String(Number(item.date.slice(8))),
      full: `${weekday}, ${label}`,
      votes: item.count,
      fill: item.count > 0 && item.count === maxDateCount ? "var(--chart-1)" : "var(--muted-foreground)",
    };
  });

  const totalOptionVotes = options.reduce((sum, item) => sum + item.count, 0);
  const optionRows = options.map((item, index) => ({
    id: item.id,
    name: item.name,
    votes: item.count,
    fill: paletteColor(index),
    percent: totalOptionVotes > 0 ? Math.round((item.count / totalOptionVotes) * 100) : 0,
  }));
  const pieData = optionRows.filter((item) => item.votes > 0);

  return (
    <Card className="shadow-soft">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-4 text-primary" />
          Results overview
        </CardTitle>
        <CardDescription>Updates automatically while you are on this page.</CardDescription>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">
            <Users className="size-3.5" />
            <CountUp value={voters} className="font-semibold tabular-nums" />
            <span>{voters === 1 ? "person voted" : "people voted"}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
            <CountUp value={invited} className="font-semibold tabular-nums" />
            <span>invited</span>
          </span>
        </div>
        {results.voterEmails !== null && <VoterAvatars emails={results.voterEmails} />}
      </CardHeader>
      <CardContent className={optionsEnabled ? "grid grid-cols-1 gap-8 md:grid-cols-2" : "grid grid-cols-1 gap-8"}>
        <div className="grid grid-cols-1 content-start gap-3">
          <h3 className="text-sm font-medium">Votes per date</h3>
          {totalDateVotes === 0 ? (
            <EmptyState>No date votes yet. Be the first to vote.</EmptyState>
          ) : (
            <ChartContainer config={barConfig} className="aspect-auto h-48 w-full">
              <BarChart data={dateData} margin={{ left: 0, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} interval={0} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={24} />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent labelFormatter={(_, payload) => payload?.[0]?.payload?.full} />}
                />
                <Bar dataKey="votes" radius={6} animationDuration={700} />
              </BarChart>
            </ChartContainer>
          )}
        </div>

        {optionsEnabled && (
          <div className="grid grid-cols-1 content-start gap-3">
            <h3 className="text-sm font-medium">{optionsLabel} share</h3>
            {options.length === 0 ? (
              <EmptyState>No options yet.</EmptyState>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {totalOptionVotes === 0 ? (
                  <EmptyState>No votes yet.</EmptyState>
                ) : (
                  <div className="relative mx-auto aspect-square w-full max-w-44">
                    <ChartContainer config={pieConfig} className="aspect-auto h-full w-full">
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="name" />} />
                        <Pie
                          data={pieData}
                          dataKey="votes"
                          nameKey="name"
                          innerRadius="62%"
                          outerRadius="100%"
                          strokeWidth={2}
                          animationDuration={700}
                        />
                      </PieChart>
                    </ChartContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <CountUp value={totalOptionVotes} className="text-xl font-semibold tabular-nums" />
                      <span className="text-xs text-muted-foreground">
                        {totalOptionVotes === 1 ? "vote" : "votes"}
                      </span>
                    </div>
                  </div>
                )}
                <ul className="grid grid-cols-1 max-h-40 gap-1.5 overflow-y-auto pr-1 text-sm">
                  {optionRows.map((item) => (
                    <li key={item.id} className="flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: item.votes > 0 ? item.fill : "var(--muted)" }}
                      />
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {item.votes} · {item.percent}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
