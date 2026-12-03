import { Download, Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { Badge, Button } from "./ui";
import { useUpdater } from "../lib/useUpdater";

export function UpdateIndicator() {
  const { update, checking, error, downloadAndInstall } = useUpdater();

  if (!update && !checking && !error) {
    return null;
  }

  if (checking && !update) {
    return (
      <Badge tone="blue">
        <Loader2 className="h-3 w-3 animate-spin" />
        Checking…
      </Badge>
    );
  }

  if (error) {
    return (
      <Badge tone="amber">
        <AlertCircle className="h-3 w-3" />
        Update check failed
      </Badge>
    );
  }

  if (update) {
    return (
      <div className="flex items-center gap-2">
        <Badge tone="green">
          <CheckCircle className="h-3 w-3" />
          v{update.version} available
        </Badge>
        <Button
          variant="secondary"
          onClick={downloadAndInstall}
          disabled={checking}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          {checking ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Installing…
            </>
          ) : (
            <>
              <Download className="h-3 w-3" />
              Update
            </>
          )}
        </Button>
      </div>
    );
  }

  return null;
}