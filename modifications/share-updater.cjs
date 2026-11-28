// Modified community build: never install upstream binaries over these features.
module.exports=function registerShareUpdater(ipcMain,version){
 const message='这是提示词工作台分享版，请使用分享者提供的新安装包更新。';
 const delivery={mode:'manual-release',reason:'community-build',releaseUrl:null};
 const noUpdate={hasUpdate:false,currentVersion:version,updateDelivery:delivery,message};
 const success=data=>({success:true,data});
 ipcMain.handle('updater-check-update',async()=>success(noUpdate));
 ipcMain.handle('updater-check-all-versions',async()=>success({currentVersion:version,stable:noUpdate,prerelease:noUpdate,updateDelivery:delivery,message}));
 ipcMain.handle('updater-get-ignored-versions',async()=>success({stable:null,prerelease:null}));
 for(const event of ['updater-start-download','updater-install-update','updater-download-specific-version','updater-open-release-page','updater-ignore-version','updater-unignore-version'])ipcMain.handle(event,async()=>({success:false,error:message}));
};
