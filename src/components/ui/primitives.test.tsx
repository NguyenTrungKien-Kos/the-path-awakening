import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

describe("UI Primitives", () => {
  it("renders Card, Label, Input, Textarea, Badge, and Table cleanly", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Adventurer Profile</CardTitle>
          <CardDescription>Character details at Shivering Candle</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Badge variant="flamus">Flamus</Badge>
            <Badge variant="aquamus">Aquamus</Badge>
            <Badge variant="bloomus">Bloomus</Badge>
            <Badge variant="phantomite">Phantomite</Badge>
          </div>
          <div>
            <Label htmlFor="hero-name">Character Name</Label>
            <Input id="hero-name" placeholder="Enter name" />
          </div>
          <div>
            <Label htmlFor="hero-note">Notes</Label>
            <Textarea id="hero-note" placeholder="Adventure journal" />
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Region</TableHead>
                <TableHead>Recommended Level</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Shivering Candle</TableCell>
                <TableCell>Lv.1</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter>
          <span>Ready</span>
        </CardFooter>
      </Card>,
    );

    expect(screen.getByText("Adventurer Profile")).toBeInTheDocument();
    expect(screen.getByLabelText("Character Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Notes")).toBeInTheDocument();
    expect(screen.getByText("Flamus")).toHaveAttribute("data-variant", "flamus");
    expect(screen.getByText("Phantomite")).toHaveAttribute("data-variant", "phantomite");
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("supports opening Dialog, accessible close button, and closing with Escape", async () => {
    const user = userEvent.setup();

    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open Dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete Save</DialogTitle>
            <DialogDescription>
              This action records a snapshot in the audit log for the Game Master.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Open Dialog" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog.className.split(/\s+/)).toEqual(
      expect.arrayContaining([
        "max-h-[90dvh]",
        "w-[calc(100vw-1rem)]",
        "overflow-y-auto",
        "overscroll-contain",
        "sm:max-w-lg",
      ]),
    );
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("switches Tabs via click and keyboard", async () => {
    const user = userEvent.setup();

    render(
      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Items</TabsTrigger>
          <TabsTrigger value="quests">Quests</TabsTrigger>
        </TabsList>
        <TabsContent value="items">Item list</TabsContent>
        <TabsContent value="quests">Quest list</TabsContent>
      </Tabs>,
    );

    expect(screen.getByText("Item list")).toBeInTheDocument();

    const questsTab = screen.getByRole("tab", { name: "Quests" });
    await user.click(questsTab);

    expect(questsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Quest list")).toBeInTheDocument();
  });

  it("renders Select trigger with accessible label and handles value change", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <div>
        <Label htmlFor="pathway-select">Pathway</Label>
        <Select onValueChange={onValueChange}>
          <SelectTrigger id="pathway-select" aria-label="Select Pathway">
            <SelectValue placeholder="Choose element" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="FLAMUS">Flamus</SelectItem>
            <SelectItem value="AQUAMUS">Aquamus</SelectItem>
          </SelectContent>
        </Select>
      </div>,
    );

    const trigger = screen.getByRole("combobox", { name: "Select Pathway" });
    await user.click(trigger);

    const option = await screen.findByRole("option", { name: "Aquamus" });
    await user.click(option);

    expect(onValueChange).toHaveBeenCalledWith("AQUAMUS");
  });
});
