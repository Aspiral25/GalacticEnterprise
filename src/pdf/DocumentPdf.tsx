import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { kindLabel, money, shortDate } from "../lib/documents";
import type { BusinessProfile, DocumentDetail } from "../lib/types";

const colors = {
  ink: "#111827",
  muted: "#6b7280",
  line: "#e5e7eb",
  brand: "#4f46e5",
  brandSoft: "#eef2ff",
  soft: "#f9fafb",
  white: "#ffffff",
};

const styles = StyleSheet.create({
  page: {
    padding: 0,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: colors.ink,
    lineHeight: 1.5,
    backgroundColor: colors.white,
  },
  accentBand: {
    height: 6,
    backgroundColor: colors.brand,
  },
  content: {
    padding: 40,
    paddingBottom: 60,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  business: { flexDirection: "row", gap: 12, maxWidth: "58%" },
  logo: { width: 46, height: 46, objectFit: "contain" },
  logoFallback: {
    width: 46,
    height: 46,
    borderRadius: 8,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetter: { color: colors.white, fontSize: 22, fontFamily: "Helvetica-Bold" },
  businessName: { fontSize: 15, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  businessLine: { color: colors.muted, fontSize: 8 },
  docMeta: { alignItems: "flex-end", marginLeft: 16 },
  docType: {
    color: colors.brand,
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.5,
    lineHeight: 1.2,
  },
  docNumber: { color: colors.muted, fontSize: 9, marginTop: 8, lineHeight: 1.2 },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 28,
    marginBottom: 30,
  },
  label: {
    fontSize: 7,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 1,
    fontFamily: "Helvetica-Bold",
    marginBottom: 6,
  },
  clientName: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  clientAttn: { fontSize: 8, color: colors.muted, marginTop: 1 },
  clientAddress: { fontSize: 8, color: colors.ink, marginTop: 4, lineHeight: 1.4 },
  deliveryLine: { fontSize: 8, color: colors.brand, fontFamily: "Helvetica-Bold", marginTop: 6 },
  metaRight: { alignItems: "flex-end" },
  metaValue: { fontSize: 9, marginTop: 3 },
  metaValueMuted: { fontSize: 9, marginTop: 3, color: colors.muted },
  table: { marginBottom: 20 },
  tableHead: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 10,
    backgroundColor: colors.brandSoft,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  headCell: {
    fontSize: 7,
    color: colors.brand,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tableRowAlt: {
    backgroundColor: colors.soft,
  },
  colPart: { width: "18%", color: colors.brand, fontFamily: "Helvetica-Bold", fontSize: 8 },
  colDescription: { width: "43%", paddingRight: 8 },
  colQty: { width: "10%", textAlign: "right" },
  colPrice: { width: "14%", textAlign: "right" },
  colAmount: { width: "15%", textAlign: "right", fontFamily: "Helvetica-Bold" },
  totalsBlock: { alignItems: "flex-end", marginTop: 6 },
  totalsRow: {
    flexDirection: "row",
    width: 220,
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  totalLabel: { color: colors.muted },
  grandTotal: {
    flexDirection: "row",
    width: 220,
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.brand,
    color: colors.white,
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
  },
  grandTotalLabel: { color: colors.white, fontSize: 11 },
  notes: { marginTop: 32, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  notesGrid: { flexDirection: "row", gap: 28 },
  notesColumn: { flex: 1 },
  noteText: { color: colors.muted, fontSize: 8, whiteSpace: "pre-wrap" },
  footer: {
    position: "absolute",
    left: 40,
    right: 40,
    bottom: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
    color: colors.muted,
    fontSize: 7,
  },
});

export function DocumentPdf({ detail, profile }: { detail: DocumentDetail; profile: BusinessProfile }) {
  const { document, lines } = detail;
  const businessLines = [
    profile.address_line1,
    profile.address_line2,
    [profile.city, profile.region].filter(Boolean).join(", "),
    [profile.postal_code, profile.country].filter(Boolean).join(" "),
    profile.phone,
    profile.email,
    profile.website,
  ].filter(Boolean) as string[];

  const contactLine = [profile.phone, profile.email, profile.website]
    .filter(Boolean)
    .join("  ·  ");

  const clientAddressLines = (document.client_address || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <Document
      title={`${kindLabel[document.kind]} ${document.number}`}
      author={profile.name || "GalacticEnterprise"}
      subject={`${kindLabel[document.kind]} for ${document.client_name}`}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.accentBand} fixed />
        <View style={styles.content}>
          <View style={styles.header} fixed>
            <View style={styles.business}>
              {profile.logo_data_url ? (
                <Image src={profile.logo_data_url} style={styles.logo} />
              ) : (
                <View style={styles.logoFallback}>
                  <Text style={styles.logoLetter}>{(profile.name || "G").charAt(0)}</Text>
                </View>
              )}
              <View>
                <Text style={styles.businessName}>{profile.name || "Your business"}</Text>
                {businessLines.slice(0, 4).map((line, index) => (
                  <Text key={index} style={styles.businessLine}>{line}</Text>
                ))}
              </View>
            </View>
            <View style={styles.docMeta}>
              <Text style={styles.docType}>{kindLabel[document.kind]}</Text>
              <Text style={styles.docNumber}>{document.number}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={{ maxWidth: "55%" }}>
              <Text style={styles.label}>{document.kind === "invoice" ? "Bill to" : "Prepared for"}</Text>
              <Text style={styles.clientName}>{document.client_name}</Text>
              {clientAddressLines.map((line, index) => (
                <Text key={index} style={styles.clientAddress}>{line}</Text>
              ))}
              {document.delivery_type && (
                <Text style={styles.deliveryLine}>Delivery: {document.delivery_type}</Text>
              )}
            </View>
            <View style={styles.metaRight}>
              <Text style={styles.label}>Details</Text>
              <Text style={styles.metaValue}>Issued {shortDate(document.issue_date)}</Text>
              {document.due_date && (
                <Text style={styles.metaValue}>Due {shortDate(document.due_date)}</Text>
              )}
              <Text style={styles.metaValueMuted}>Currency {document.currency}</Text>
            </View>
          </View>

          <View style={styles.table}>
            <View style={styles.tableHead}>
              <Text style={[styles.headCell, styles.colPart]}>Part no.</Text>
              <Text style={[styles.headCell, styles.colDescription]}>Description</Text>
              <Text style={[styles.headCell, styles.colQty]}>Qty</Text>
              <Text style={[styles.headCell, styles.colPrice]}>Unit price</Text>
              <Text style={[styles.headCell, styles.colAmount]}>Amount</Text>
            </View>
            {lines.map((line, index) => (
              <View
                key={line.id}
                style={[styles.tableRow, index % 2 === 1 ? styles.tableRowAlt : {}]}
                wrap={false}
              >
                <Text style={styles.colPart}>{line.part_number || "—"}</Text>
                <Text style={styles.colDescription}>{line.description}</Text>
                <Text style={styles.colQty}>{line.quantity}</Text>
                <Text style={styles.colPrice}>{money(line.unit_price_cents)}</Text>
                <Text style={styles.colAmount}>{money(line.line_total_cents)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.totalsBlock}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text>{money(document.subtotal_cents)}</Text>
            </View>
            <View style={styles.grandTotal}>
              <Text style={styles.grandTotalLabel}>Total ({document.currency})</Text>
              <Text>{money(document.total_cents)}</Text>
            </View>
          </View>

          {(document.notes || document.terms || profile.default_terms) && (
            <View style={styles.notes} wrap={false}>
              <View style={styles.notesGrid}>
                {document.notes && (
                  <View style={styles.notesColumn}>
                    <Text style={styles.label}>Notes</Text>
                    <Text style={styles.noteText}>{document.notes}</Text>
                  </View>
                )}
                <View style={styles.notesColumn}>
                  <Text style={styles.label}>Terms</Text>
                  <Text style={styles.noteText}>
                    {document.terms || profile.default_terms || "Payment due on receipt."}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={styles.footer} fixed>
          <Text>{contactLine || profile.name || "GalacticEnterprise"}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}