import ScreenContainer from "@/src/components/layout/ScreenContainer";
import ReportSettings from "@/src/screens/private/Reporting/ReportSettings";

export default function Page() {
  return (
    <ScreenContainer virtualized refreshable={false}>
      <ReportSettings />
    </ScreenContainer>
  );
}
