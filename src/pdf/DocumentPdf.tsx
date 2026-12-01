import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { kindLabel, money, shortDate, statusLabel } from "../lib/documents";
import type { BusinessProfile, DocumentDetail } from "../lib/types";

const colors = {
  ink: "#0f172a",
  muted: "#64748b",
  line: "#e2e8f0",
  brand: "#4f46e5",
  soft: "#f8fafc",
  green: "#047857",
};

const styles = StyleSheet.create({
  page: {
    padding: 44,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: colors.ink,
    lineHeight: 1.5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 22,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  business: { flexDirection: "row", gap: 12, maxWidth: "55%" },
  logo: { width: 44, height: 44, objectFit: "contain" },
  logoFallback: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetter: { color: "#ffffff", fontSize: 20, fontFamily: "Helvetica-Bold" },
  businessName: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  businessLine: { color: colors.muted, fontSize: 8 },
  docMeta: { alignItems: "flex-end" },
  docType: {
    color: colors.brand,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  docNumber: { fontSize: 18, fontFamily: "Helvetica-Bold", marginTop: 4 },
  statusPill: {
    marginTop: 7,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: colors.soft,
    color: colors.green,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 26,
  },
  label: {
    fontSize: 7,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 1,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  clientName: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  metaRight: { alignItems: "flex-end" },
  metaValue: { fontSize: 9, marginTop: 2 },
  table: { marginBottom: 18 },
  tableHead: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: colors.soft,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  headCell: {
    fontSize: 7,
    color: colors.muted,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  colPart: { width: "18%", color: colors.brand, fontFamily: "Helvetica-Bold", fontSize: 8 },
  colDescription: { width: "43%", paddingRight: 8 },
  colQty: { width: "10%", textAlign: "right" },
  colPrice: { width: "14%", textAlign: "right" },
  colAmount: { width: "15%", textAlign: "right", fontFamily: "Helvetica-Bold" },
  totalsBlock: { alignItems: "flex-end", marginTop: 4 },
  totalsRow: { flexDirection: "row", width: 190, justifyContent: "space-between", paddingVertical: 3 },
  totalLabel: { color: colors.muted },
  grandTotal: {
    flexDirection: "row",
    width: 190,
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 5,
    paddingTop: 8,
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
  },
  notes: { marginTop: 26, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  notesGrid: { flexDirection: "row", gap: 24 },
  notesColumn: { flex: 1 },
  noteText: { color: colors.muted, fontSize: 8, whiteSpace: "pre-wrap" },
  footer: {
    position: "absolute",
    left: 44,
    right: 44,
    bottom: 26,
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

  return (
    <Document
      title={`${kindLabel[document.kind]} ${document.number}`}
      author={profile.name || "GalacticEnterprise"}
      subject={`${kindLabel[document.kind]} for ${document.client_name}`}
    >
      <Page size="A4" style={styles.page}>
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
            <Text style={styles.statusPill}>{statusLabel[document.status]}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View>
            <Text style={styles.label}>Prepared for</Text>
            <Text style={styles.clientName}>{document.client_name}</Text>
          </View>
          <View style={styles.metaRight}>
            <Text style={styles.label}>Details</Text>
            <Text style={styles.metaValue}>Issued {shortDate(document.issue_date)}</Text>
            {document.due_date && (
              <Text style={styles.metaValue}>Due {shortDate(document.due_date)}</Text>
            )}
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
          {lines.map((line) => (
            <View key={line.id} style={styles.tableRow} wrap={false}>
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
            <Text>Total ({document.currency})</Text>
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

        <View style={styles.footer} fixed>
          <Text>{profile.name || "GalacticEnterprise"} · {profile.email || ""}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
