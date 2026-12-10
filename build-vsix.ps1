# Empaqueta la extensión en ibmi-line-commands-<version>.vsix sin Node ni vsce.
# Usa dist\extension.js tal cual: si cambias src\extension.ts, compila antes (npm run package).
# Mismo contenido que generaba vsce: package.json, readme, changelog, licencia, dist e icono.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$root = $PSScriptRoot
$pkg = Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
function X([string]$s) { [System.Security.SecurityElement]::Escape($s) }

# zip entry -> project file
$files = [ordered]@{
  'extension/package.json'      = 'package.json'
  'extension/readme.md'         = 'README.md'
  'extension/changelog.md'      = 'CHANGELOG.md'
  'extension/LICENSE.txt'       = 'LICENSE'
  'extension/dist/extension.js' = 'dist\extension.js'
}
if ($pkg.icon) { $files["extension/$($pkg.icon)"] = $pkg.icon -replace '/', '\' }
$icon = if ($pkg.icon) { "<Icon>extension/$($pkg.icon)</Icon>" } else { '' }
$iconAsset = if ($pkg.icon) { "<Asset Type=`"Microsoft.VisualStudio.Services.Icons.Default`" Path=`"extension/$($pkg.icon)`" Addressable=`"true`" />" } else { '' }

$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="$($pkg.name)" Version="$($pkg.version)" Publisher="$($pkg.publisher)" />
    <DisplayName>$(X $pkg.displayName)</DisplayName>
    <Description xml:space="preserve">$(X $pkg.description)</Description>
    <Tags>$(X ((@($pkg.keywords) + 'keybindings') -join ','))</Tags>
    <Categories>$(X ($pkg.categories -join ','))</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="$($pkg.engines.vscode)" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionPack" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace" />
      <Property Id="Microsoft.VisualStudio.Code.LocalizedLanguages" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.EnabledApiProposals" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true" />
      <Property Id="Microsoft.VisualStudio.Services.GitHubFlavoredMarkdown" Value="true" />
      <Property Id="Microsoft.VisualStudio.Services.Content.Pricing" Value="Free"/>
    </Properties>
    <License>extension/LICENSE.txt</License>
    $icon
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code"/>
  </Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/readme.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Changelog" Path="extension/changelog.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true" />
    $iconAsset
  </Assets>
</PackageManifest>
"@

$contentTypes = @"
<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".json" ContentType="application/json"/><Default Extension=".js" ContentType="application/javascript"/><Default Extension=".md" ContentType="text/markdown"/><Default Extension=".txt" ContentType="text/plain"/><Default Extension=".png" ContentType="image/png"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>
"@

$out = Join-Path $root ("{0}-{1}.vsix" -f $pkg.name, $pkg.version)
if (Test-Path $out) { Remove-Item $out }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$zip = [System.IO.Compression.ZipFile]::Open($out, 'Create')
try {
  foreach ($t in @(@('extension.vsixmanifest', $manifest), @('[Content_Types].xml', $contentTypes))) {
    $w = New-Object System.IO.StreamWriter($zip.CreateEntry($t[0]).Open(), $utf8); $w.Write($t[1]); $w.Dispose()
  }
  foreach ($k in $files.Keys) {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root $files[$k]), $k) | Out-Null
  }
} finally { $zip.Dispose() }
Write-Host "Generado: $out"
