import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import VillaCombobox from "@/app/(admin)/maki-admin/manual-reservations/ekle/VillaCombobox";

const villas = [
  { id: "1", title: "Villa Mavi", slug: "villa-mavi", real_title: "Villa Aydoğdu" },
  { id: "2", title: "Villa Deniz", slug: "villa-deniz", real_title: null },
];

Element.prototype.scrollIntoView = vi.fn();

describe("VillaCombobox — gerçek adla arama", () => {
  it("gerçek ad (TR karaktersiz yazılsa da) ile villa bulunur", () => {
    render(<VillaCombobox villas={villas} value="" onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button"));
    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "aydogdu" } });
    expect(screen.getByText("Villa Mavi")).toBeTruthy();
    expect(screen.queryByText("Villa Deniz")).toBeNull();
    expect(screen.getByText("Gerçek ad: Villa Aydoğdu")).toBeTruthy();
  });
});
