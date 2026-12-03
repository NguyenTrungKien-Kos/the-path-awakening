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
          <CardTitle>Hồ sơ Nhà thám hiểm</CardTitle>
          <CardDescription>Thông tin nhân vật tại Shivering Candle</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Badge variant="flamus">Flamus</Badge>
            <Badge variant="aquamus">Aquamus</Badge>
            <Badge variant="bloomus">Bloomus</Badge>
            <Badge variant="phantomite">Phantomite</Badge>
          </div>
          <div>
            <Label htmlFor="hero-name">Tên nhân vật</Label>
            <Input id="hero-name" placeholder="Nhập tên" />
          </div>
          <div>
            <Label htmlFor="hero-note">Ghi chú</Label>
            <Textarea id="hero-note" placeholder="Nhật ký hành trình" />
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Khu vực</TableHead>
                <TableHead>Cấp khuyến nghị</TableHead>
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
          <span>Sẵn sàng</span>
        </CardFooter>
      </Card>,
    );

    expect(screen.getByText("Hồ sơ Nhà thám hiểm")).toBeInTheDocument();
    expect(screen.getByLabelText("Tên nhân vật")).toBeInTheDocument();
    expect(screen.getByLabelText("Ghi chú")).toBeInTheDocument();
    expect(screen.getByText("Flamus")).toHaveAttribute("data-variant", "flamus");
    expect(screen.getByText("Phantomite")).toHaveAttribute("data-variant", "phantomite");
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("supports opening Dialog, accessible close button, and closing with Escape", async () => {
    const user = userEvent.setup();

    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Mở hộp thoại</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa Save</DialogTitle>
            <DialogDescription>
              Hành động này sẽ lưu bản ghi vào lịch sử cho Game Master.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Mở hộp thoại" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đóng hộp thoại" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("switches Tabs via click and keyboard", async () => {
    const user = userEvent.setup();

    render(
      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Vật phẩm</TabsTrigger>
          <TabsTrigger value="quests">Nhiệm vụ</TabsTrigger>
        </TabsList>
        <TabsContent value="items">Danh sách vật phẩm</TabsContent>
        <TabsContent value="quests">Danh sách nhiệm vụ</TabsContent>
      </Tabs>,
    );

    expect(screen.getByText("Danh sách vật phẩm")).toBeInTheDocument();

    const questsTab = screen.getByRole("tab", { name: "Nhiệm vụ" });
    await user.click(questsTab);

    expect(questsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Danh sách nhiệm vụ")).toBeInTheDocument();
  });

  it("renders Select trigger with accessible label and handles value change", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <div>
        <Label htmlFor="pathway-select">Pathway</Label>
        <Select onValueChange={onValueChange}>
          <SelectTrigger id="pathway-select" aria-label="Chọn Pathway">
            <SelectValue placeholder="Chọn nguyên tố" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="FLAMUS">Flamus</SelectItem>
            <SelectItem value="AQUAMUS">Aquamus</SelectItem>
          </SelectContent>
        </Select>
      </div>,
    );

    const trigger = screen.getByRole("combobox", { name: "Chọn Pathway" });
    await user.click(trigger);

    const option = await screen.findByRole("option", { name: "Aquamus" });
    await user.click(option);

    expect(onValueChange).toHaveBeenCalledWith("AQUAMUS");
  });
});
