Add-Type -AssemblyName System.Drawing

$srcPath = "C:\Users\welli\Downloads\Verdefy-Painel\customer-source\dist\icons\app-512.png"
$destPath = "C:\Users\welli\Downloads\verdefy-icon-1024.png"
$destPathProject = "C:\Users\welli\Downloads\Verdefy-Painel\customer-source\dist\icons\verdefy-icon-1024.png"

$src = [System.Drawing.Image]::FromFile($srcPath)
$dest = New-Object System.Drawing.Bitmap 1024, 1024
$g = [System.Drawing.Graphics]::FromImage($dest)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::FromArgb(8, 125, 89)) # #087d59 emerald background

# Draw src centered with padding
$pad = 128
$drawW = 1024 - ($pad * 2)
$drawH = 1024 - ($pad * 2)
$g.DrawImage($src, $pad, $pad, $drawW, $drawH)

$dest.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
$dest.Save($destPathProject, [System.Drawing.Imaging.ImageFormat]::Png)

$g.Dispose()
$dest.Dispose()
$src.Dispose()

Write-Output "Icon created successfully at $destPath and $destPathProject"
